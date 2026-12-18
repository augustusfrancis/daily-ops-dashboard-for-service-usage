import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { cleanRows } from '../src/cleanRows.js';

test('drops exact duplicate and logs it', () => {
  const rows = [
    { date: '2026-10-01', service: 'api', region: 'us-east-1', requests: 100, errors: 5, p95_ms: 50, cost_usd: 10 },
    { date: '2026-10-01', service: 'api', region: 'us-east-1', requests: 100, errors: 5, p95_ms: 50, cost_usd: 10 },
  ];
  
  const { clean, issues } = cleanRows(rows);
  
  assert.strictEqual(clean.length, 1, 'Should keep only first row');
  assert.strictEqual(issues.length, 1, 'Should log one issue');
  assert.strictEqual(issues[0].issue_type, 'duplicate');
  assert.strictEqual(issues[0].action_taken, 'dropped');
});

test('quarantines conflicting row with same date/service', () => {
  const rows = [
    { date: '2026-10-01', service: 'api', region: 'us-east-1', requests: 100, errors: 5, p95_ms: 50, cost_usd: 10 },
    { date: '2026-10-01', service: 'api', region: 'ap-south-1', requests: 200, errors: 10, p95_ms: 60, cost_usd: 20 },
  ];
  
  const { clean, issues } = cleanRows(rows);
  
  assert.strictEqual(clean.length, 1, 'Should keep only first row');
  assert.strictEqual(issues.length, 1, 'Should log mislabeled issue');
  assert.strictEqual(issues[0].issue_type, 'mislabeled');
  assert.match(issues[0].action_taken, /quarantined/);
});

test('normalizes service name casing', () => {
  const rows = [
    { date: '2026-10-01', service: 'Payments-API', region: 'us-east-1', requests: 100, errors: 5, p95_ms: 50, cost_usd: 10 },
  ];
  
  const { clean } = cleanRows(rows);
  
  assert.strictEqual(clean[0].service, 'payments-api', 'Should lowercase service name');
});

test('sets negative cost to null and logs it', () => {
  const rows = [
    { date: '2026-10-01', service: 'api', region: 'us-east-1', requests: 100, errors: 5, p95_ms: 50, cost_usd: -10.5 },
  ];
  
  const { clean, issues } = cleanRows(rows);
  
  assert.strictEqual(clean.length, 1, 'Row should be kept');
  assert.strictEqual(clean[0].cost_usd, null, 'Cost should be null');
  assert.strictEqual(issues.length, 1);
  assert.strictEqual(issues[0].issue_type, 'negative_cost');
  assert.match(issues[0].action_taken, /kept/);
});

test('keeps null p95 and logs it', () => {
  const rows = [
    { date: '2026-10-01', service: 'api', region: 'us-east-1', requests: 100, errors: 5, p95_ms: null, cost_usd: 10 },
  ];
  
  const { clean, issues } = cleanRows(rows);
  
  assert.strictEqual(clean.length, 1, 'Row should be kept');
  assert.strictEqual(clean[0].p95_ms, null, 'p95_ms should be null');
  assert.strictEqual(issues.length, 1);
  assert.strictEqual(issues[0].issue_type, 'missing_p95');
});

test('drops invalid row when errors > requests', () => {
  const rows = [
    { date: '2026-10-01', service: 'api', region: 'us-east-1', requests: 100, errors: 150, p95_ms: 50, cost_usd: 10 },
  ];
  
  const { clean, issues } = cleanRows(rows);
  
  assert.strictEqual(clean.length, 0, 'Should drop invalid row');
  assert.strictEqual(issues.length, 1);
  assert.strictEqual(issues[0].issue_type, 'invalid_row');
  assert.strictEqual(issues[0].action_taken, 'dropped');
});

test('reports missing days within global date range', () => {
  const rows = [
    { date: '2026-10-01', service: 'api', region: 'us-east-1', requests: 100, errors: 5, p95_ms: 50, cost_usd: 10 },
    { date: '2026-10-03', service: 'api', region: 'us-east-1', requests: 100, errors: 5, p95_ms: 50, cost_usd: 10 },
    { date: '2026-10-02', service: 'other', region: 'us-east-1', requests: 100, errors: 5, p95_ms: 50, cost_usd: 10 },
  ];
  
  const { clean, issues } = cleanRows(rows);
  
  assert.strictEqual(clean.length, 3);
  const missingDayIssues = issues.filter(i => i.issue_type === 'missing_day');
  
  // Global range is 2026-10-01 to 2026-10-03
  // 'api' is missing 2026-10-02
  // 'other' is missing 2026-10-01 and 2026-10-03
  assert.strictEqual(missingDayIssues.length, 3, 'Should report 3 missing days across global range');
  
  const apiMissing = missingDayIssues.find(i => i.service_raw === 'api');
  assert.strictEqual(apiMissing.usage_date, '2026-10-02');
  assert.strictEqual(apiMissing.action_taken, 'reported only');
});

test('does not mutate input array', () => {
  const rows = [
    { date: '2026-10-01', service: 'api', region: 'us-east-1', requests: 100, errors: 5, p95_ms: 50, cost_usd: -10 },
  ];
  const original = JSON.parse(JSON.stringify(rows));
  
  cleanRows(rows);
  
  assert.deepStrictEqual(rows, original, 'Input should not be mutated');
});

test('integration: processes real service-usage.json', () => {
  const data = JSON.parse(readFileSync('../data/service-usage.json', 'utf-8'));
  const { clean, issues } = cleanRows(data);
  
  console.log('\n📊 Real data integration test:');
  console.log(`  Total rows in file: ${data.length}`);
  console.log(`  Clean rows: ${clean.length}`);
  console.log(`  Issues found: ${issues.length}`);
  
  // Count by issue type
  const issueTypes = {};
  for (const issue of issues) {
    issueTypes[issue.issue_type] = (issueTypes[issue.issue_type] || 0) + 1;
  }
  console.log('  Issue breakdown:');
  for (const [type, count] of Object.entries(issueTypes)) {
    console.log(`    ${type}: ${count}`);
  }
  
  // Verify accounting: clean + (dropped + quarantined) = total
  const droppedOrQuarantined = issues.filter(i => 
    i.action_taken === 'dropped' || i.action_taken.includes('quarantined')
  ).length;
  console.log(`  Dropped/quarantined: ${droppedOrQuarantined}`);
  console.log(`  Accounting check: ${clean.length} + ${droppedOrQuarantined} = ${clean.length + droppedOrQuarantined} (input: ${data.length})`);
  
  assert.strictEqual(clean.length + droppedOrQuarantined, data.length, 
    'Clean + dropped/quarantined should equal input count');
  
  // Verify expected issue types exist
  assert.ok(issueTypes.duplicate, 'Should have duplicate issues');
  assert.ok(issueTypes.mislabeled, 'Should have mislabeled issues');
  assert.ok(issueTypes.negative_cost, 'Should have negative_cost issues');
  assert.ok(issueTypes.missing_p95, 'Should have missing_p95 issues');
  assert.ok(issueTypes.missing_day, 'Should have missing_day issues');
  
  console.log('  ✓ All expected issue types found\n');
});
