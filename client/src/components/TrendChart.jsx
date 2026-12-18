import { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot } from 'recharts';
import { formatDate, formatPercent, formatNumber, formatCurrency } from '../format';

export default function TrendChart({ usage, loading, error, onRetry, selectedService }) {
  const [metric, setMetric] = useState('error_rate');

  if (loading) {
    return (
      <div className="chart-section">
        <h3>Daily Trend</h3>
        <div className="chart-container">Loading chart...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="chart-section">
        <h3>Daily Trend</h3>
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
        <h3>Daily Trend</h3>
        <div className="chart-container" style={{ color: '#6b7280' }}>
          No data available in the selected date range.
        </div>
      </div>
    );
  }

  // Determine chart title based on metric and service selection
  const getMetricLabel = () => {
    if (metric === 'error_rate') return 'Error rate';
    if (metric === 'p95_ms') return 'p95 latency';
    return 'Cost';
  };

  const serviceLabel = selectedService || 'all services';
  const chartTitle = `${getMetricLabel()}, ${serviceLabel}`;

  const getYAxisLabel = () => {
    if (metric === 'error_rate') return 'Error Rate (%)';
    if (metric === 'p95_ms') return 'p95 Latency (ms)';
    return 'Cost (USD)';
  };

  // Prepare data: convert error_rate to percentage for chart
  const chartData = usage.map(d => ({
    ...d,
    displayDate: formatDate(d.date),
    error_rate_pct: d.error_rate !== null ? d.error_rate * 100 : null,
  }));

  const dataKey = metric === 'error_rate' ? 'error_rate_pct' : metric === 'p95_ms' ? 'p95_ms' : 'cost_usd';

  // Find incomplete days (only for all-services view)
  const incompleteDays = [];
  if (!selectedService && chartData.length > 0) {
    // Find maximum service counts
    const maxServicesCount = Math.max(...chartData.map(d => d.services_count || 0));
    const maxCostServicesCount = Math.max(...chartData.map(d => d.cost_services_count || 0));

    chartData.forEach(d => {
      const countField = metric === 'cost_usd' ? 'cost_services_count' : 'services_count';
      const maxCount = metric === 'cost_usd' ? maxCostServicesCount : maxServicesCount;
      
      if (d[countField] && d[countField] < maxCount) {
        incompleteDays.push({
          date: d.date,
          displayDate: d.displayDate,
          count: d[countField],
          maxCount,
          value: d[dataKey],
        });
      }
    });
  }

  // Custom tooltip with human-readable labels
  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;
    
    const value = payload[0].value;
    const date = payload[0].payload.displayDate;
    
    let formattedValue;
    let label;
    if (metric === 'error_rate') {
      formattedValue = value !== null ? formatPercent(value / 100) : 'N/A';
      label = 'Error rate';
    } else if (metric === 'p95_ms') {
      formattedValue = value !== null ? `${formatNumber(value)} ms` : 'N/A';
      label = 'p95 latency';
    } else {
      formattedValue = value !== null ? formatCurrency(value) : 'N/A';
      label = 'Cost';
    }

    return (
      <div style={{ background: 'white', padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: '4px' }}>
        <div style={{ fontSize: '0.875rem', marginBottom: '4px', color: '#6b7280' }}>{date}</div>
        <div style={{ fontSize: '0.95rem', fontWeight: 500 }}>{label}: {formattedValue}</div>
      </div>
    );
  };

  return (
    <div className="chart-section">
      <div className="chart-header-wrapper">
        <h3 className="chart-title">{chartTitle}</h3>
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
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis 
              dataKey="displayDate" 
              tick={{ fontSize: 12 }}
              interval="preserveStartEnd"
              angle={window.innerWidth < 768 ? -45 : 0}
              textAnchor={window.innerWidth < 768 ? "end" : "middle"}
              height={window.innerWidth < 768 ? 60 : 30}
            />
            <YAxis 
              label={{ value: getYAxisLabel(), angle: -90, position: 'insideLeft', style: { fontSize: 12 } }}
              tick={{ fontSize: 12 }}
              width={60}
            />
            <Tooltip content={<CustomTooltip />} />
            <Line 
              type="linear"  /* Straight lines, no curve smoothing */
              dataKey={dataKey} 
              stroke="#2563eb" 
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls={false}
            />
            {/* Mark incomplete days with hollow dots */}
            {incompleteDays.map(d => (
              <ReferenceDot
                key={d.date}
                x={d.displayDate}
                y={d.value}
                r={5}
                fill="white"
                stroke="#dc2626"
                strokeWidth={2}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Show note below the chart if there are incomplete days */}
      {incompleteDays.length > 0 && (
        <div className="chart-notes">
          {incompleteDays.map(d => (
            <div key={d.date} className="chart-note">
              <span style={{ color: '#dc2626', marginRight: '0.5rem' }}>●</span>
              {d.displayDate}: only {d.count} of {d.maxCount} services reported, so the combined value is not comparable.
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
