import pool from './db.js';
import { isGettingWorse, calculateChange, calculateCostPer1k } from './stats.js';

/**
 * Validate and parse query parameters
 * @throws {Error} with user-friendly message on validation failure
 */
function validateParams(query) {
  const params = {
    service: query.service || null,
    from: query.from || null,
    to: query.to || null,
  };

  // Validate date formats
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (params.from && !dateRegex.test(params.from)) {
    throw new Error('Invalid from date format. Expected YYYY-MM-DD');
  }
  if (params.to && !dateRegex.test(params.to)) {
    throw new Error('Invalid to date format. Expected YYYY-MM-DD');
  }

  // Validate from <= to
  if (params.from && params.to && params.from > params.to) {
    throw new Error('from date must be before or equal to to date');
  }

  return params;
}

/**
 * Build WHERE clause and parameters for filtering
 * @returns {{ whereClause: string, queryParams: any[], nextIndex: number }}
 */
function buildWhereClause(params, startIndex = 1) {
  const conditions = [];
  const queryParams = [];
  let paramIndex = startIndex;

  if (params.service) {
    conditions.push(`s.name = $${paramIndex++}`);
    queryParams.push(params.service);
  }
  if (params.from) {
    conditions.push(`du.usage_date >= $${paramIndex++}`);
    queryParams.push(params.from);
  }
  if (params.to) {
    conditions.push(`du.usage_date <= $${paramIndex++}`);
    queryParams.push(params.to);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereClause, queryParams, nextIndex: paramIndex };
}

/**
 * Verify service exists
 */
async function verifyService(serviceName) {
  if (!serviceName) return;
  
  const result = await pool.query(
    'SELECT 1 FROM services WHERE name = $1',
    [serviceName]
  );
  
  if (result.rows.length === 0) {
    throw new Error(`Unknown service: ${serviceName}`);
  }
}

/**
 * GET /api/services - List all services
 */
export async function getServices(req, res) {
  try {
    const result = await pool.query(
      'SELECT name FROM services ORDER BY name'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching services:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * GET /api/summary - Aggregate summary with 7-day windows
 */
export async function getSummary(req, res) {
  try {
    const params = validateParams(req.query);
    await verifyService(params.service);

    // Get anchor date (latest date in filtered data, or 'to' param)
    const { whereClause: anchorWhere, queryParams: anchorParams } = buildWhereClause(params);
    const anchorQuery = `
      SELECT ${params.to ? `'${params.to}'::date` : 'MAX(du.usage_date)'} as anchor
      FROM daily_usage du
      JOIN services s ON du.service_id = s.id
      ${anchorWhere}
    `;
    const anchorResult = await pool.query(anchorQuery, anchorParams);
    const anchor = anchorResult.rows[0].anchor;

    if (!anchor) {
      return res.json({
        range: { from: params.from, to: params.to },
        period: null,
        last_7d: null,
        prev_7d: null,
        change: null,
      });
    }

    // Calculate time windows
    const last7dEnd = anchor;
    const last7dStart = new Date(anchor);
    last7dStart.setDate(last7dStart.getDate() - 6);
    const prev7dEnd = new Date(anchor);
    prev7dEnd.setDate(prev7dEnd.getDate() - 7);
    const prev7dStart = new Date(anchor);
    prev7dStart.setDate(prev7dStart.getDate() - 13);

    const formatDate = (d) => d.toISOString().split('T')[0];

    // Period metrics (entire range)
    const { whereClause: periodWhere, queryParams: periodParams } = buildWhereClause(params);
    const periodQuery = `
      SELECT 
        MIN(du.usage_date) as from_date,
        MAX(du.usage_date) as to_date,
        SUM(du.requests) as requests,
        SUM(du.errors) as errors,
        CASE WHEN SUM(du.requests) > 0 
          THEN SUM(du.errors)::numeric / SUM(du.requests) 
          ELSE NULL END as error_rate,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY du.p95_ms) FILTER (WHERE du.p95_ms IS NOT NULL) as p95_ms,
        SUM(du.cost_usd) as cost_usd,
        SUM(CASE WHEN du.cost_usd IS NOT NULL THEN du.requests ELSE 0 END) as requests_with_cost
      FROM daily_usage du
      JOIN services s ON du.service_id = s.id
      ${periodWhere}
    `;
    const periodResult = await pool.query(periodQuery, periodParams);
    const period = periodResult.rows[0];

    // If no data in the requested range, return empty result
    if (!period.from_date || !period.to_date) {
      return res.json({
        range: { from: params.from || null, to: params.to || null },
        last_7d_window: null,
        prev_7d_window: null,
        period: {
          requests: 0,
          errors: 0,
          error_rate: null,
          p95_ms: null,
          cost_usd: null,
          cost_per_1k: null,
        },
        last_7d: {
          requests: 0,
          error_rate: null,
          p95_ms: null,
          cost_per_1k: null,
        },
        prev_7d: {
          requests: 0,
          error_rate: null,
          p95_ms: null,
          cost_per_1k: null,
        },
        change: {
          error_rate: null,
          p95_ms: null,
          cost_per_1k: null,
        },
      });
    }

    // Last 7 days metrics
    const last7dQuery = `
      SELECT 
        SUM(du.requests) as requests,
        SUM(du.errors) as errors,
        CASE WHEN SUM(du.requests) > 0 
          THEN SUM(du.errors)::numeric / SUM(du.requests) 
          ELSE NULL END as error_rate,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY du.p95_ms) FILTER (WHERE du.p95_ms IS NOT NULL) as p95_ms,
        SUM(du.cost_usd) as cost_usd,
        SUM(CASE WHEN du.cost_usd IS NOT NULL THEN du.requests ELSE 0 END) as requests_with_cost
      FROM daily_usage du
      JOIN services s ON du.service_id = s.id
      WHERE du.usage_date >= $1 AND du.usage_date <= $2
        ${params.service ? 'AND s.name = $3' : ''}
    `;
    const last7dParams = [formatDate(last7dStart), last7dEnd];
    if (params.service) last7dParams.push(params.service);
    const last7dResult = await pool.query(last7dQuery, last7dParams);
    const last7d = last7dResult.rows[0];

    // Previous 7 days metrics
    const prev7dParams = [formatDate(prev7dStart), formatDate(prev7dEnd)];
    if (params.service) prev7dParams.push(params.service);
    const prev7dResult = await pool.query(last7dQuery, prev7dParams);
    const prev7d = prev7dResult.rows[0];

    // Format response
    res.json({
      range: {
        from: period.from_date,
        to: period.to_date,
      },
      last_7d_window: {
        start: formatDate(last7dStart),
        end: last7dEnd,
      },
      prev_7d_window: {
        start: formatDate(prev7dStart),
        end: formatDate(prev7dEnd),
      },
      period: {
        requests: parseInt(period.requests) || 0,
        errors: parseInt(period.errors) || 0,
        error_rate: period.error_rate ? parseFloat(period.error_rate) : null,
        p95_ms: period.p95_ms ? parseFloat(period.p95_ms) : null,
        cost_usd: period.cost_usd ? parseFloat(period.cost_usd) : null,
        cost_per_1k: calculateCostPer1k(
          period.cost_usd ? parseFloat(period.cost_usd) : null,
          parseInt(period.requests_with_cost) || 0
        ),
      },
      last_7d: {
        requests: parseInt(last7d.requests) || 0,
        error_rate: last7d.error_rate ? parseFloat(last7d.error_rate) : null,
        p95_ms: last7d.p95_ms ? parseFloat(last7d.p95_ms) : null,
        cost_per_1k: calculateCostPer1k(
          last7d.cost_usd ? parseFloat(last7d.cost_usd) : null,
          parseInt(last7d.requests_with_cost) || 0
        ),
      },
      prev_7d: {
        requests: parseInt(prev7d.requests) || 0,
        error_rate: prev7d.error_rate ? parseFloat(prev7d.error_rate) : null,
        p95_ms: prev7d.p95_ms ? parseFloat(prev7d.p95_ms) : null,
        cost_per_1k: calculateCostPer1k(
          prev7d.cost_usd ? parseFloat(prev7d.cost_usd) : null,
          parseInt(prev7d.requests_with_cost) || 0
        ),
      },
      change: {
        error_rate: calculateChange(
          last7d.error_rate ? parseFloat(last7d.error_rate) : null,
          prev7d.error_rate ? parseFloat(prev7d.error_rate) : null
        ),
        p95_ms: calculateChange(
          last7d.p95_ms ? parseFloat(last7d.p95_ms) : null,
          prev7d.p95_ms ? parseFloat(prev7d.p95_ms) : null
        ),
        cost_per_1k: calculateChange(
          calculateCostPer1k(last7d.cost_usd ? parseFloat(last7d.cost_usd) : null, parseInt(last7d.requests_with_cost) || 0),
          calculateCostPer1k(prev7d.cost_usd ? parseFloat(prev7d.cost_usd) : null, parseInt(prev7d.requests_with_cost) || 0)
        ),
      },
    });
  } catch (error) {
    if (error.message && (error.message.includes('Invalid') || error.message.includes('Unknown') || error.message.includes('from date') || error.message.includes('to date'))) {
      return res.status(400).json({ error: error.message });
    }
    console.error('Error in getSummary:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * GET /api/services/stats - Per-service stats with getting_worse flag
 */
export async function getServicesStats(req, res) {
  try {
    const params = validateParams(req.query);

    // Get anchor date
    const { whereClause: anchorWhere, queryParams: anchorParams } = buildWhereClause(params);
    const anchorQuery = `
      SELECT ${params.to ? `'${params.to}'::date` : 'MAX(du.usage_date)'} as anchor
      FROM daily_usage du
      JOIN services s ON du.service_id = s.id
      ${anchorWhere}
    `;
    const anchorResult = await pool.query(anchorQuery, anchorParams);
    const anchor = anchorResult.rows[0].anchor;

    if (!anchor) {
      return res.json([]); // Return empty array when no data in range
    }

    // Calculate time windows
    const last7dEnd = anchor;
    const last7dStart = new Date(anchor);
    last7dStart.setDate(last7dStart.getDate() - 6);
    const prev7dEnd = new Date(anchor);
    prev7dEnd.setDate(prev7dEnd.getDate() - 7);
    const prev7dStart = new Date(anchor);
    prev7dStart.setDate(prev7dStart.getDate() - 13);

    const formatDate = (d) => d.toISOString().split('T')[0];

    // Get stats per service  
    const { whereClause, queryParams } = buildWhereClause(params);
    
    // Build parameter list for time windows
    const last7dParams = [formatDate(last7dStart), last7dEnd];
    if (params.service) last7dParams.push(params.service);
    
    const prev7dParams = [formatDate(prev7dStart), formatDate(prev7dEnd)];
    if (params.service) prev7dParams.push(params.service);
    
    const statsQuery = `
      WITH service_stats AS (
        SELECT 
          s.name as service,
          MIN(du.region) as region,
          SUM(du.requests) as requests,
          SUM(du.errors) as errors,
          CASE WHEN SUM(du.requests) > 0 
            THEN SUM(du.errors)::numeric / SUM(du.requests) 
            ELSE NULL END as error_rate,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY du.p95_ms) FILTER (WHERE du.p95_ms IS NOT NULL) as p95_ms,
          SUM(du.cost_usd) as cost_usd,
          SUM(CASE WHEN du.cost_usd IS NOT NULL THEN du.requests ELSE 0 END) as requests_with_cost
        FROM daily_usage du
        JOIN services s ON du.service_id = s.id
        ${whereClause}
        GROUP BY s.name
      ),
      last_7d AS (
        SELECT 
          s.name as service,
          SUM(du.requests) as requests,
          CASE WHEN SUM(du.requests) > 0 
            THEN SUM(du.errors)::numeric / SUM(du.requests) 
            ELSE NULL END as error_rate,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY du.p95_ms) FILTER (WHERE du.p95_ms IS NOT NULL) as p95_ms,
          SUM(du.cost_usd) as cost_usd,
          SUM(CASE WHEN du.cost_usd IS NOT NULL THEN du.requests ELSE 0 END) as requests_with_cost
        FROM daily_usage du
        JOIN services s ON du.service_id = s.id
        WHERE du.usage_date >= $${queryParams.length + 1}::date AND du.usage_date <= $${queryParams.length + 2}::date
          ${params.service ? `AND s.name = $${queryParams.length + 3}` : ''}
        GROUP BY s.name
      ),
      prev_7d AS (
        SELECT 
          s.name as service,
          SUM(du.requests) as requests,
          CASE WHEN SUM(du.requests) > 0 
            THEN SUM(du.errors)::numeric / SUM(du.requests) 
            ELSE NULL END as error_rate,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY du.p95_ms) FILTER (WHERE du.p95_ms IS NOT NULL) as p95_ms,
          SUM(du.cost_usd) as cost_usd,
          SUM(CASE WHEN du.cost_usd IS NOT NULL THEN du.requests ELSE 0 END) as requests_with_cost
        FROM daily_usage du
        JOIN services s ON du.service_id = s.id
        WHERE du.usage_date >= $${queryParams.length + last7dParams.length + 1}::date 
          AND du.usage_date <= $${queryParams.length + last7dParams.length + 2}::date
          ${params.service ? `AND s.name = $${queryParams.length + last7dParams.length + 3}` : ''}
        GROUP BY s.name
      )
      SELECT 
        ss.service,
        ss.region,
        ss.requests,
        ss.error_rate,
        ss.p95_ms,
        ss.cost_usd,
        ss.requests_with_cost,
        l7.error_rate as last_7d_error_rate,
        l7.p95_ms as last_7d_p95_ms,
        l7.cost_usd as last_7d_cost_usd,
        l7.requests_with_cost as last_7d_requests_with_cost,
        p7.error_rate as prev_7d_error_rate,
        p7.p95_ms as prev_7d_p95_ms,
        p7.cost_usd as prev_7d_cost_usd,
        p7.requests_with_cost as prev_7d_requests_with_cost
      FROM service_stats ss
      LEFT JOIN last_7d l7 ON ss.service = l7.service
      LEFT JOIN prev_7d p7 ON ss.service = p7.service
    `;

    const allParams = [...queryParams, ...last7dParams, ...prev7dParams];
    const result = await pool.query(statsQuery, allParams);

    // Format response with getting_worse flag
    const stats = result.rows.map((row) => {
      const last7d = {
        error_rate: row.last_7d_error_rate ? parseFloat(row.last_7d_error_rate) : null,
        p95_ms: row.last_7d_p95_ms ? parseFloat(row.last_7d_p95_ms) : null,
      };
      const prev7d = {
        error_rate: row.prev_7d_error_rate ? parseFloat(row.prev_7d_error_rate) : null,
        p95_ms: row.prev_7d_p95_ms ? parseFloat(row.prev_7d_p95_ms) : null,
      };

      return {
        service: row.service,
        region: row.region,
        requests: parseInt(row.requests) || 0,
        error_rate: row.error_rate ? parseFloat(row.error_rate) : null,
        p95_ms: row.p95_ms ? parseFloat(row.p95_ms) : null,
        cost_per_1k: calculateCostPer1k(
          row.cost_usd ? parseFloat(row.cost_usd) : null,
          parseInt(row.requests_with_cost) || 0
        ),
        last_7d: {
          error_rate: last7d.error_rate,
          p95_ms: last7d.p95_ms,
          cost_per_1k: calculateCostPer1k(
            row.last_7d_cost_usd ? parseFloat(row.last_7d_cost_usd) : null,
            parseInt(row.last_7d_requests_with_cost) || 0
          ),
        },
        prev_7d: {
          error_rate: prev7d.error_rate,
          p95_ms: prev7d.p95_ms,
          cost_per_1k: calculateCostPer1k(
            row.prev_7d_cost_usd ? parseFloat(row.prev_7d_cost_usd) : null,
            parseInt(row.prev_7d_requests_with_cost) || 0
          ),
        },
        change: {
          error_rate: calculateChange(last7d.error_rate, prev7d.error_rate),
          p95_ms: calculateChange(last7d.p95_ms, prev7d.p95_ms),
          cost_per_1k: calculateChange(
            calculateCostPer1k(row.last_7d_cost_usd ? parseFloat(row.last_7d_cost_usd) : null, parseInt(row.last_7d_requests_with_cost) || 0),
            calculateCostPer1k(row.prev_7d_cost_usd ? parseFloat(row.prev_7d_cost_usd) : null, parseInt(row.prev_7d_requests_with_cost) || 0)
          ),
        },
        getting_worse: isGettingWorse(last7d, prev7d),
      };
    });

    // Sort: flagged services first, then by error_rate descending
    stats.sort((a, b) => {
      if (a.getting_worse.flag !== b.getting_worse.flag) {
        return b.getting_worse.flag ? 1 : -1;
      }
      return (b.error_rate || 0) - (a.error_rate || 0);
    });

    res.json(stats);
  } catch (error) {
    if (error.message.includes('Invalid') || error.message.includes('Unknown')) {
      return res.status(400).json({ error: error.message });
    }
    console.error('Error in getServicesStats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * GET /api/usage - Daily time series
 */
export async function getUsage(req, res) {
  try {
    const params = validateParams(req.query);
    await verifyService(params.service);

    const { whereClause, queryParams } = buildWhereClause(params);

    let usageQuery;
    if (params.service) {
      // Single service: return daily rows
      usageQuery = `
        SELECT 
          du.usage_date as date,
          du.requests,
          du.errors,
          CASE WHEN du.requests > 0 
            THEN du.errors::numeric / du.requests 
            ELSE NULL END as error_rate,
          du.p95_ms,
          du.cost_usd
        FROM daily_usage du
        JOIN services s ON du.service_id = s.id
        ${whereClause}
        ORDER BY du.usage_date
      `;
    } else {
      // All services: aggregate per day
      usageQuery = `
        SELECT 
          du.usage_date as date,
          SUM(du.requests) as requests,
          SUM(du.errors) as errors,
          CASE WHEN SUM(du.requests) > 0 
            THEN SUM(du.errors)::numeric / SUM(du.requests) 
            ELSE NULL END as error_rate,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY du.p95_ms) FILTER (WHERE du.p95_ms IS NOT NULL) as p95_ms,
          SUM(du.cost_usd) as cost_usd,
          COUNT(DISTINCT s.id) as services_count,
          COUNT(DISTINCT CASE WHEN du.cost_usd IS NOT NULL THEN s.id END) as cost_services_count
        FROM daily_usage du
        JOIN services s ON du.service_id = s.id
        ${whereClause}
        GROUP BY du.usage_date
        ORDER BY du.usage_date
      `;
    }

    const result = await pool.query(usageQuery, queryParams);

    const usage = result.rows.map((row) => {
      const base = {
        date: row.date,
        requests: parseInt(row.requests) || 0,
        errors: parseInt(row.errors) || 0,
        error_rate: row.error_rate ? parseFloat(row.error_rate) : null,
        p95_ms: row.p95_ms ? parseFloat(row.p95_ms) : null,
        cost_usd: row.cost_usd ? parseFloat(row.cost_usd) : null,
      };
      
      // Add service counts if present (all-services view)
      if ('services_count' in row) {
        base.services_count = parseInt(row.services_count);
        base.cost_services_count = parseInt(row.cost_services_count || 0);
      }
      
      return base;
    });

    res.json(usage);
  } catch (error) {
    if (error.message.includes('Invalid') || error.message.includes('Unknown')) {
      return res.status(400).json({ error: error.message });
    }
    console.error('Error in getUsage:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * GET /api/data-quality - Data quality issues summary
 */
export async function getDataQuality(req, res) {
  try {
    const totalResult = await pool.query('SELECT COUNT(*) as total FROM data_issues');
    const total = parseInt(totalResult.rows[0].total);

    const byTypeResult = await pool.query(`
      SELECT issue_type, COUNT(*) as count
      FROM data_issues
      GROUP BY issue_type
      ORDER BY issue_type
    `);

    const by_type = {};
    for (const row of byTypeResult.rows) {
      by_type[row.issue_type] = parseInt(row.count);
    }

    const issuesResult = await pool.query(`
      SELECT issue_type, usage_date, service_raw, action_taken
      FROM data_issues
      ORDER BY issue_type, usage_date
    `);

    const issues = issuesResult.rows.map((row) => ({
      issue_type: row.issue_type,
      usage_date: row.usage_date,
      service_raw: row.service_raw,
      action_taken: row.action_taken,
    }));

    res.json({ total, by_type, issues });
  } catch (error) {
    console.error('Error in getDataQuality:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
