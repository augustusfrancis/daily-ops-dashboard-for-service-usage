import { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { formatDate, formatPercent, formatNumber, formatCurrency } from '../format';

export default function TrendChart({ usage, loading, error, onRetry }) {
  const [metric, setMetric] = useState('error_rate');

  if (loading) {
    return (
      <div className="chart-section">
        <h2>Daily Trend</h2>
        <div className="chart-container">Loading chart...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="chart-section">
        <h2>Daily Trend</h2>
        <div className="chart-container chart-error">
          <p>Error loading chart: {error.message}</p>
          <button onClick={onRetry} className="btn-primary">Retry</button>
        </div>
      </div>
    );
  }

  if (!usage || usage.length === 0) {
    return (
      <div className="chart-section">
        <h2>Daily Trend</h2>
        <div className="chart-container">No data available</div>
      </div>
    );
  }

  const getYAxisLabel = () => {
    if (metric === 'error_rate') return 'Error Rate (%)';
    if (metric === 'p95_ms') return 'p95 Latency (ms)';
    return 'Cost (USD)';
  };

  const getFormatter = () => {
    if (metric === 'error_rate') return (v) => formatPercent(v / 100); // Convert back for display
    if (metric === 'p95_ms') return formatNumber;
    return formatCurrency;
  };

  // Prepare data: convert error_rate to percentage for chart
  const chartData = usage.map(d => ({
    ...d,
    displayDate: formatDate(d.date),
    error_rate_pct: d.error_rate !== null ? d.error_rate * 100 : null,
  }));

  const dataKey = metric === 'error_rate' ? 'error_rate_pct' : metric === 'p95_ms' ? 'p95_ms' : 'cost_usd';

  return (
    <div className="chart-section">
      <div className="chart-header">
        <h2>Daily Trend</h2>
        <div className="metric-toggle">
          <button
            className={metric === 'error_rate' ? 'active' : ''}
            onClick={() => setMetric('error_rate')}
          >
            Error Rate
          </button>
          <button
            className={metric === 'p95_ms' ? 'active' : ''}
            onClick={() => setMetric('p95_ms')}
          >
            p95 Latency
          </button>
          <button
            className={metric === 'cost_usd' ? 'active' : ''}
            onClick={() => setMetric('cost_usd')}
          >
            Cost
          </button>
        </div>
      </div>

      <div className="chart-container">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis 
              dataKey="displayDate" 
              tick={{ fontSize: 12 }}
              interval="preserveStartEnd"
            />
            <YAxis 
              label={{ value: getYAxisLabel(), angle: -90, position: 'insideLeft' }}
              tick={{ fontSize: 12 }}
            />
            <Tooltip 
              formatter={(value) => {
                if (value === null) return 'N/A';
                return getFormatter()(value);
              }}
            />
            <Line 
              type="monotone" 
              dataKey={dataKey} 
              stroke="#2563eb" 
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
