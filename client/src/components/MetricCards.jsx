import { formatPercent, formatNumber, formatCurrency, formatChange, formatDate } from '../format';

function MetricCard({ title, value, formatter, last7d, change, dateRange, loading, error }) {
  if (loading) {
    return (
      <div className="metric-card">
        <div className="metric-title">{title}</div>
        <div className="metric-value">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="metric-card metric-card-error">
        <div className="metric-title">{title}</div>
        <div className="metric-value">Error</div>
      </div>
    );
  }

  const changeData = formatChange(change);

  return (
    <div className="metric-card">
      <div className="metric-title">{title}</div>
      <div className="metric-value">{formatter(value)}</div>
      <div className="metric-details">
        Last 7 days: {formatter(last7d)}
        {changeData.text !== '—' && (
          <span className={`metric-change ${changeData.className}`}>
            {' '}
            <span className="change-arrow" aria-label={changeData.className === 'change-bad' ? 'increase' : 'decrease'}>
              {changeData.arrow}
            </span>
            {' '}
            {changeData.text}
          </span>
        )}
      </div>
      {dateRange && (
        <div className="metric-period" style={{ fontSize: '0.8rem', color: '#9ca3af', marginTop: '0.5rem' }}>
          {dateRange}
        </div>
      )}
    </div>
  );
}

export default function MetricCards({ summary, loading, error }) {
  // Check if the date range is outside the dataset (all values are null/0)
  const noData = summary && 
    summary.period?.requests === 0 && 
    summary.period?.error_rate === null &&
    summary.period?.p95_ms === null;

  // Format date range caption if available
  let dateRange = null;
  if (summary?.last_7d_window && summary?.prev_7d_window) {
    const last7dStr = `${formatDate(summary.last_7d_window.start)}–${formatDate(summary.last_7d_window.end)}`;
    const prev7dStr = `${formatDate(summary.prev_7d_window.start)}–${formatDate(summary.prev_7d_window.end)}`;
    dateRange = `${last7dStr} vs ${prev7dStr}`;
  }

  // If no data in selected range, show a helpful message
  if (noData) {
    return (
      <div className="metric-cards">
        <div className="metric-card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '2rem', background: '#fef3c7', border: '1px solid #fde68a' }}>
          <div style={{ fontSize: '1.1rem', fontWeight: 500, color: '#92400e', marginBottom: '0.5rem' }}>
            📅 No data in selected date range
          </div>
          <div style={{ fontSize: '0.9rem', color: '#78350f' }}>
            Dataset contains data from <strong>Oct 1–30, 2026</strong> only. Please select dates within this range.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="metric-cards">
      <MetricCard
        title="Error Rate"
        value={summary?.period?.error_rate}
        formatter={formatPercent}
        last7d={summary?.last_7d?.error_rate}
        change={summary?.change?.error_rate}
        dateRange={dateRange}
        loading={loading}
        error={error}
      />
      <MetricCard
        title="p95 Latency (median)"
        value={summary?.period?.p95_ms}
        formatter={(v) => v === null || v === undefined ? '—' : `${formatNumber(v)} ms`}
        last7d={summary?.last_7d?.p95_ms}
        change={summary?.change?.p95_ms}
        dateRange={dateRange}
        loading={loading}
        error={error}
      />
      <MetricCard
        title="Cost per 1,000 requests"
        value={summary?.period?.cost_per_1k}
        formatter={formatCurrency}
        last7d={summary?.last_7d?.cost_per_1k}
        change={summary?.change?.cost_per_1k}
        dateRange={dateRange}
        loading={loading}
        error={error}
      />
    </div>
  );
}
