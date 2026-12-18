import { formatPercent, formatNumber, formatCurrency, formatChange } from '../format';

function MetricCard({ title, value, formatter, last7d, change, loading, error }) {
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
    </div>
  );
}

export default function MetricCards({ summary, loading, error }) {
  return (
    <div className="metric-cards">
      <MetricCard
        title="Error Rate"
        value={summary?.period?.error_rate}
        formatter={formatPercent}
        last7d={summary?.last_7d?.error_rate}
        change={summary?.change?.error_rate}
        loading={loading}
        error={error}
      />
      <MetricCard
        title="p95 Latency (median)"
        value={summary?.period?.p95_ms}
        formatter={(v) => v === null || v === undefined ? '—' : `${formatNumber(v)} ms`}
        last7d={summary?.last_7d?.p95_ms}
        change={summary?.change?.p95_ms}
        loading={loading}
        error={error}
      />
      <MetricCard
        title="Cost per 1,000 requests"
        value={summary?.period?.cost_per_1k}
        formatter={formatCurrency}
        last7d={summary?.last_7d?.cost_per_1k}
        change={summary?.change?.cost_per_1k}
        loading={loading}
        error={error}
      />
    </div>
  );
}
