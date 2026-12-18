import { useState, useMemo } from 'react';
import { formatPercent, formatNumber, formatCurrency, formatChange } from '../format';

export default function ServiceTable({ stats, loading, error, onRetry, onServiceClick }) {
  const [search, setSearch] = useState('');
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState('asc');

  // Filter and sort - must be before early returns to maintain hook order
  const filteredAndSorted = useMemo(() => {
    if (!stats || stats.length === 0) return [];
    
    let filtered = stats.filter(s => 
      s.service.toLowerCase().includes(search.toLowerCase())
    );

    if (sortColumn) {
      filtered = [...filtered].sort((a, b) => {
        let aVal, bVal;
        
        if (sortColumn === 'service') {
          aVal = a.service;
          bVal = b.service;
        } else if (sortColumn === 'error_rate') {
          aVal = a.error_rate ?? -1;
          bVal = b.error_rate ?? -1;
        } else if (sortColumn === 'p95_ms') {
          aVal = a.p95_ms ?? -1;
          bVal = b.p95_ms ?? -1;
        } else if (sortColumn === 'cost_per_1k') {
          aVal = a.cost_per_1k ?? -1;
          bVal = b.cost_per_1k ?? -1;
        } else if (sortColumn === 'change') {
          aVal = a.change?.error_rate ?? -1;
          bVal = b.change?.error_rate ?? -1;
        }

        if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }, [stats, search, sortColumn, sortDirection]);

  if (loading) {
    return <div className="table-container">Loading services...</div>;
  }

  if (error) {
    return (
      <div className="table-container table-error">
        <p>Error loading services: {error.message}</p>
        <button onClick={onRetry} className="btn-primary">Retry</button>
      </div>
    );
  }

  if (!stats || stats.length === 0) {
    return (
      <div className="table-section">
        <div className="table-header">
          <h2>Services</h2>
        </div>
        <div className="table-container" style={{ padding: '2rem', textAlign: 'center', color: '#6b7280' }}>
          No services found in the selected date range.
        </div>
      </div>
    );
  }

  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  return (
    <div className="table-section">
      <div className="table-header">
        <h2>Services</h2>
        <input
          type="search"
          placeholder="Search services..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="search-input"
          aria-label="Search services"
        />
      </div>

      <div className="table-container">
        <table className="service-table">
          <thead>
            <tr>
              <th>
                <button onClick={() => handleSort('service')} className="sort-btn">
                  Service {sortColumn === 'service' && (sortDirection === 'asc' ? '↑' : '↓')}
                </button>
              </th>
              <th>
                <button onClick={() => handleSort('error_rate')} className="sort-btn">
                  Error Rate {sortColumn === 'error_rate' && (sortDirection === 'asc' ? '↑' : '↓')}
                </button>
              </th>
              <th>
                <button onClick={() => handleSort('p95_ms')} className="sort-btn">
                  p95 (ms) {sortColumn === 'p95_ms' && (sortDirection === 'asc' ? '↑' : '↓')}
                </button>
              </th>
              <th>
                <button onClick={() => handleSort('cost_per_1k')} className="sort-btn">
                  Cost per 1k {sortColumn === 'cost_per_1k' && (sortDirection === 'asc' ? '↑' : '↓')}
                </button>
              </th>
              <th>
                <button onClick={() => handleSort('change')} className="sort-btn">
                  Error rate vs prev 7 days {sortColumn === 'change' && (sortDirection === 'asc' ? '↑' : '↓')}
                </button>
              </th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSorted.map((s) => {
              const changeData = formatChange(s.change?.error_rate);
              return (
                <tr 
                  key={s.service} 
                  onClick={() => onServiceClick(s.service)}
                  className="clickable-row"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onServiceClick(s.service)}
                >
                  <td><strong>{s.service}</strong></td>
                  <td>{formatPercent(s.error_rate)}</td>
                  <td>{s.p95_ms ? formatNumber(s.p95_ms) : '—'}</td>
                  <td>{formatCurrency(s.cost_per_1k)}</td>
                  <td className={changeData.className}>
                    {changeData.arrow} {changeData.text}
                  </td>
                  <td>
                    {s.getting_worse?.flag ? (
                      <span 
                        className="badge badge-warning" 
                        title={s.getting_worse.reasons.join(', ')}
                      >
                        Worse
                      </span>
                    ) : (
                      <span className="badge badge-ok">OK</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
