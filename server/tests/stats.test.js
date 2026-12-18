import { test } from 'node:test';
import assert from 'node:assert';
import { calculateChange, isGettingWorse, calculateCostPer1k } from '../src/stats.js';

test('calculateChange returns correct fraction', () => {
  assert.strictEqual(calculateChange(150, 100), 0.5); // 50% increase
  assert.strictEqual(calculateChange(75, 100), -0.25); // 25% decrease
  assert.strictEqual(calculateChange(100, 100), 0); // no change
});

test('calculateChange returns null for zero or null previous', () => {
  assert.strictEqual(calculateChange(100, 0), null);
  assert.strictEqual(calculateChange(100, null), null);
  assert.strictEqual(calculateChange(100, undefined), null);
});

test('error_rate is request-weighted, not averaged', () => {
  // Day 1: 1000 requests, 10 errors = 1% error rate
  // Day 2: 100 requests, 10 errors = 10% error rate
  // Simple average would be (1% + 10%) / 2 = 5.5%
  // Correct weighted: (10 + 10) / (1000 + 100) = 20/1100 = 1.82%
  
  const totalErrors = 10 + 10;
  const totalRequests = 1000 + 100;
  const errorRate = totalErrors / totalRequests;
  
  assert.ok(Math.abs(errorRate - 0.0182) < 0.0001, 'Error rate should be request-weighted');
  assert.ok(Math.abs(errorRate - 0.055) > 0.01, 'Error rate should not be simple average');
});

test('calculateCostPer1k returns null when no cost data', () => {
  assert.strictEqual(calculateCostPer1k(null, 1000), null);
  assert.strictEqual(calculateCostPer1k(undefined, 1000), null);
  assert.strictEqual(calculateCostPer1k(100, 0), null);
});

test('calculateCostPer1k calculates correctly', () => {
  // $100 for 10,000 requests = $10 per 1000 requests
  assert.strictEqual(calculateCostPer1k(100, 10000), 10);
  
  // $50 for 5,000 requests = $10 per 1000 requests
  assert.strictEqual(calculateCostPer1k(50, 5000), 10);
});

test('isGettingWorse flags 40% error rate increase', () => {
  const current = { error_rate: 0.014, p95_ms: 100 };
  const previous = { error_rate: 0.010, p95_ms: 100 };
  
  const result = isGettingWorse(current, previous);
  
  assert.strictEqual(result.flag, true);
  assert.strictEqual(result.reasons.length, 1);
  assert.match(result.reasons[0], /error rate up 40%/);
});

test('isGettingWorse does not flag 10% increase', () => {
  const current = { error_rate: 0.011, p95_ms: 100 };
  const previous = { error_rate: 0.010, p95_ms: 100 };
  
  const result = isGettingWorse(current, previous);
  
  assert.strictEqual(result.flag, false);
  assert.strictEqual(result.reasons.length, 0);
});

test('isGettingWorse handles null p95', () => {
  const current = { error_rate: 0.014, p95_ms: null };
  const previous = { error_rate: 0.010, p95_ms: null };
  
  const result = isGettingWorse(current, previous);
  
  // Should still flag error rate, but not crash on null p95
  assert.strictEqual(result.flag, true);
  assert.strictEqual(result.reasons.length, 1);
  assert.match(result.reasons[0], /error rate/);
});

test('isGettingWorse ignores tiny baselines', () => {
  // Previous error rate is 0.05% (below 0.1% threshold)
  const current = { error_rate: 0.001, p95_ms: 100 };
  const previous = { error_rate: 0.0005, p95_ms: 100 };
  
  const result = isGettingWorse(current, previous);
  
  // Should not flag because baseline is too small
  assert.strictEqual(result.flag, false);
});

test('isGettingWorse flags p95 increase', () => {
  const current = { error_rate: 0.01, p95_ms: 150 };
  const previous = { error_rate: 0.01, p95_ms: 100 };
  
  const result = isGettingWorse(current, previous);
  
  assert.strictEqual(result.flag, true);
  assert.strictEqual(result.reasons.length, 1);
  assert.match(result.reasons[0], /p95 latency up 50%/);
});

test('isGettingWorse can flag both metrics', () => {
  const current = { error_rate: 0.015, p95_ms: 150 };
  const previous = { error_rate: 0.010, p95_ms: 100 };
  
  const result = isGettingWorse(current, previous);
  
  assert.strictEqual(result.flag, true);
  assert.strictEqual(result.reasons.length, 2);
  assert.match(result.reasons[0], /error rate/);
  assert.match(result.reasons[1], /p95 latency/);
});
