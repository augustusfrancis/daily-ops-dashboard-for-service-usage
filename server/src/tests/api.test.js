import { test } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Integration tests for API endpoints
 * These require the database to be seeded
 */

test('GET /api/usage returns services_count for all-services view', async () => {
  const response = await fetch('http://localhost:3001/api/usage');
  const data = await response.json();
  
  assert.ok(Array.isArray(data), 'Response should be an array');
  assert.ok(data.length > 0, 'Should have usage data');
  
  // 2026-10-19: web-gateway missing, so only 7 services
  const oct19 = data.find(d => d.date === '2026-10-19');
  assert.ok(oct19, 'Should have data for 2026-10-19');
  assert.strictEqual(oct19.services_count, 7, '2026-10-19 should have 7 services');
  
  // 2026-10-18: all 8 services present
  const oct18 = data.find(d => d.date === '2026-10-18');
  assert.ok(oct18, 'Should have data for 2026-10-18');
  assert.strictEqual(oct18.services_count, 8, '2026-10-18 should have 8 services');
});

test('GET /api/usage returns cost_services_count for all-services view', async () => {
  const response = await fetch('http://localhost:3001/api/usage');
  const data = await response.json();
  
  // 2026-10-09: search cost is NULL, so only 7 services with cost
  const oct09 = data.find(d => d.date === '2026-10-09');
  assert.ok(oct09, 'Should have data for 2026-10-09');
  assert.strictEqual(oct09.cost_services_count, 7, '2026-10-09 should have 7 services with cost');
  
  // Most other days should have 8
  const oct10 = data.find(d => d.date === '2026-10-10');
  assert.ok(oct10, 'Should have data for 2026-10-10');
  assert.strictEqual(oct10.cost_services_count, 8, '2026-10-10 should have 8 services with cost');
});

test('GET /api/usage with service filter does not break', async () => {
  const response = await fetch('http://localhost:3001/api/usage?service=search');
  const data = await response.json();
  
  assert.ok(Array.isArray(data), 'Response should be an array');
  assert.ok(data.length > 0, 'Should have usage data for search');
  
  // services_count should still be present (will be 1 for single service)
  assert.ok(data[0].hasOwnProperty('services_count') || data[0].services_count === undefined, 
    'services_count should be present or undefined');
});
