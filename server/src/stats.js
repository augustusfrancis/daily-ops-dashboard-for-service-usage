/**
 * stats.js: Pure functions for metric calculations and "getting worse" detection
 */

/**
 * Calculate the change fraction between current and previous values
 * @returns {number|null} fraction change, or null if previous is 0/null
 */
export function calculateChange(current, previous) {
  if (previous === null || previous === undefined || previous === 0) {
    return null;
  }
  return (current - previous) / previous;
}

/**
 * Determine if a service is getting worse based on error rate and p95 changes
 * @param {object} current - Current window metrics { error_rate, p95_ms }
 * @param {object} previous - Previous window metrics { error_rate, p95_ms }
 * @param {number} threshold - Threshold for flagging (default 0.25 = 25%)
 * @returns {{ flag: boolean, reasons: string[] }}
 */
export function isGettingWorse(current, previous, threshold = 0.25) {
  const reasons = [];
  let flag = false;

  // Check error rate (ignore if baseline is tiny)
  if (
    current.error_rate !== null &&
    current.error_rate !== undefined &&
    previous.error_rate !== null &&
    previous.error_rate !== undefined &&
    previous.error_rate >= 0.001 // 0.1% minimum baseline
  ) {
    const change = calculateChange(current.error_rate, previous.error_rate);
    if (change !== null && change > threshold) {
      const pct = Math.round(change * 100);
      reasons.push(`error rate up ${pct}% vs previous 7 days`);
      flag = true;
    }
  }

  // Check p95 latency
  if (
    current.p95_ms !== null &&
    current.p95_ms !== undefined &&
    previous.p95_ms !== null &&
    previous.p95_ms !== undefined
  ) {
    const change = calculateChange(current.p95_ms, previous.p95_ms);
    if (change !== null && change > threshold) {
      const pct = Math.round(change * 100);
      reasons.push(`p95 latency up ${pct}% vs previous 7 days`);
      flag = true;
    }
  }

  return { flag, reasons };
}

/**
 * Calculate cost per 1000 requests (null-safe)
 * @param {number|null} totalCost - sum of cost_usd (non-null only)
 * @param {number} totalRequests - sum of requests (for rows with non-null cost)
 * @returns {number|null}
 */
export function calculateCostPer1k(totalCost, totalRequests) {
  if (totalCost === null || totalCost === undefined || totalRequests === 0) {
    return null;
  }
  return (totalCost / totalRequests) * 1000;
}
