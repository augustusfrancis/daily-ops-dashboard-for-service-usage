import { test } from 'node:test';
import assert from 'node:assert';
import { formatPercent, formatCurrency, formatNumber, formatChange } from './format.js';

test('formatPercent handles null', () => {
  assert.strictEqual(formatPercent(null), '—');
  assert.strictEqual(formatPercent(undefined), '—');
  assert.strictEqual(formatPercent(NaN), '—');
});

test('formatPercent formats correctly', () => {
  assert.strictEqual(formatPercent(0.1234), '12.34%');
  assert.strictEqual(formatPercent(0.005), '0.50%');
  assert.strictEqual(formatPercent(1), '100.00%');
});

test('formatCurrency handles null', () => {
  assert.strictEqual(formatCurrency(null), '—');
  assert.strictEqual(formatCurrency(undefined), '—');
});

test('formatCurrency formats correctly', () => {
  assert.strictEqual(formatCurrency(10.5), '$10.50');
  assert.strictEqual(formatCurrency(0), '$0.00');
  assert.strictEqual(formatCurrency(1234.567), '$1234.57');
});

test('formatNumber handles null', () => {
  assert.strictEqual(formatNumber(null), '—');
  assert.strictEqual(formatNumber(undefined), '—');
});

test('formatNumber formats with thousands separator', () => {
  assert.strictEqual(formatNumber(1234), '1,234');
  assert.strictEqual(formatNumber(1234567), '1,234,567');
});

test('formatChange returns increase as bad', () => {
  const result = formatChange(0.4); // 40% increase
  assert.strictEqual(result.arrow, '↑');
  assert.strictEqual(result.className, 'change-bad');
  assert.strictEqual(result.text, '40%'); // toFixed(1) removes trailing zero
});

test('formatChange returns decrease as good', () => {
  const result = formatChange(-0.2); // 20% decrease
  assert.strictEqual(result.arrow, '↓');
  assert.strictEqual(result.className, 'change-good');
  assert.strictEqual(result.text, '20%'); // toFixed(1) removes trailing zero
});

test('formatChange handles null', () => {
  const result = formatChange(null);
  assert.strictEqual(result.text, '—');
  assert.strictEqual(result.arrow, '');
});
