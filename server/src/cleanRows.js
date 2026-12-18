/**
 * cleanRows: pure function to clean and validate service usage data
 * 
 * @param {Array} rows - raw usage data from JSON
 * @returns {{ clean: Array, issues: Array }}
 */
export function cleanRows(rows) {
  const clean = [];
  const issues = [];
  const seen = new Map(); // key: "date|service", value: row index for conflict detection

  // Process each row in file order
  for (const raw of rows) {
    const service_raw = raw.service?.toString().trim() || '';
    const service = service_raw.toLowerCase();
    const date = raw.date;
    const key = `${date}|${service}`;

    // Basic validation: required fields and business rules
    if (!date || !service_raw || 
        typeof raw.requests !== 'number' || raw.requests < 0 ||
        typeof raw.errors !== 'number' || raw.errors < 0 ||
        raw.errors > raw.requests) {
      issues.push({
        issue_type: 'invalid_row',
        usage_date: date || null,
        service_raw,
        action_taken: 'dropped',
        raw_row: raw,
      });
      continue;
    }

    // Check for duplicate or conflict
    if (seen.has(key)) {
      const firstRow = rows[seen.get(key)];
      
      // Exact duplicate: all data fields match
      if (firstRow.region === raw.region &&
          firstRow.requests === raw.requests &&
          firstRow.errors === raw.errors &&
          firstRow.p95_ms === raw.p95_ms &&
          firstRow.cost_usd === raw.cost_usd) {
        issues.push({
          issue_type: 'duplicate',
          usage_date: date,
          service_raw,
          action_taken: 'dropped',
          raw_row: raw,
        });
        continue;
      }
      
      // Conflict: same date/service, different data
      issues.push({
        issue_type: 'mislabeled',
        usage_date: date,
        service_raw,
        action_taken: 'quarantined (not loaded; conflicts with existing row)',
        raw_row: raw,
      });
      continue;
    }

    // Handle negative cost
    let cost_usd = raw.cost_usd;
    if (typeof cost_usd === 'number' && cost_usd < 0) {
      issues.push({
        issue_type: 'negative_cost',
        usage_date: date,
        service_raw,
        action_taken: 'row kept, cost set to NULL',
        raw_row: raw,
      });
      cost_usd = null;
    }

    // Handle missing p95
    let p95_ms = raw.p95_ms;
    if (p95_ms === null || p95_ms === undefined) {
      issues.push({
        issue_type: 'missing_p95',
        usage_date: date,
        service_raw,
        action_taken: 'row kept, p95 NULL',
        raw_row: raw,
      });
      p95_ms = null;
    }

    // Store the row
    seen.set(key, rows.indexOf(raw));
    clean.push({
      date,
      service,
      region: raw.region,
      requests: raw.requests,
      errors: raw.errors,
      p95_ms,
      cost_usd,
    });
  }

  // Detect missing days for each service (using global date range)
  const serviceData = new Map(); // service -> Set of dates
  let globalMinDate = null;
  let globalMaxDate = null;
  
  for (const row of clean) {
    if (!serviceData.has(row.service)) {
      serviceData.set(row.service, new Set([row.date]));
    } else {
      serviceData.get(row.service).add(row.date);
    }
    
    // Track global min/max
    if (!globalMinDate || row.date < globalMinDate) globalMinDate = row.date;
    if (!globalMaxDate || row.date > globalMaxDate) globalMaxDate = row.date;
  }

  // Check for gaps in the global date range for each service
  if (globalMinDate && globalMaxDate) {
    const minDate = new Date(globalMinDate);
    const maxDate = new Date(globalMaxDate);
    
    for (const [service, dates] of serviceData) {
      for (let d = new Date(minDate); d <= maxDate; d.setDate(d.getDate() + 1)) {
        const dateStr = d.toISOString().split('T')[0];
        if (!dates.has(dateStr)) {
          issues.push({
            issue_type: 'missing_day',
            usage_date: dateStr,
            service_raw: service,
            action_taken: 'reported only',
            raw_row: {},
          });
        }
      }
    }
  }

  return { clean, issues };
}
