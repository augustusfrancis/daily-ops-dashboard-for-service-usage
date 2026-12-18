import { useState } from 'react';
import { formatDate } from '../format';

// Map internal issue types to human-readable labels
function formatIssueType(type) {
  const labels = {
    'mislabeled': 'conflicting row',
    'missing_day': 'missing day',
    'missing_p95': 'missing p95',
    'negative_cost': 'negative cost',
    'duplicate': 'duplicate',
    'invalid_row': 'invalid row',
  };
  return labels[type] || type;
}

export default function DataNotes({ dataQuality, loading }) {
  const [expanded, setExpanded] = useState(false);

  if (loading) {
    return <div className="data-notes">Loading data quality...</div>;
  }

  if (!dataQuality) {
    return null;
  }

  return (
    <div className="data-notes">
      <button 
        className="data-notes-toggle"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
      >
        <span className="toggle-icon" aria-hidden="true">
          {expanded ? '👁️' : '👁️'}
          {expanded && <span className="eye-slash">⃠</span>}
        </span>
        ℹ {dataQuality.total} data issue{dataQuality.total !== 1 ? 's' : ''} found in the source file.
        <span className="toggle-text">{expanded ? 'Hide' : 'View'} details</span>
      </button>

      {expanded && (
        <div className="data-notes-content">
          <h3>Data Quality Issues</h3>
          <div className="issue-summary">
            {Object.entries(dataQuality.by_type).map(([type, count]) => (
              <span key={type} className="issue-badge">
                {formatIssueType(type)}: {count}
              </span>
            ))}
          </div>

          <table className="issues-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Date</th>
                <th>Service</th>
                <th>Action Taken</th>
              </tr>
            </thead>
            <tbody>
              {dataQuality.issues.map((issue, idx) => (
                <tr key={idx}>
                  <td><code>{formatIssueType(issue.issue_type)}</code></td>
                  <td>{issue.usage_date ? formatDate(issue.usage_date) : '—'}</td>
                  <td>{issue.service_raw || '—'}</td>
                  <td className="action-taken">{issue.action_taken}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
