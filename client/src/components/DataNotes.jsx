import { useState } from 'react';
import { formatDate } from '../format';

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
        ℹ {dataQuality.total} data issue{dataQuality.total !== 1 ? 's' : ''} found in the source file.
        {' '}
        <span className="toggle-text">{expanded ? 'Hide' : 'View'} details</span>
      </button>

      {expanded && (
        <div className="data-notes-content">
          <h3>Data Quality Issues</h3>
          <div className="issue-summary">
            {Object.entries(dataQuality.by_type).map(([type, count]) => (
              <span key={type} className="issue-badge">
                {type}: {count}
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
              {dataQuality.issues.map((issue, idx) => {
                // Display "conflicting row" for mislabeled, keep DB value unchanged
                const displayType = issue.issue_type === 'mislabeled' ? 'conflicting row' : issue.issue_type;
                return (
                  <tr key={idx}>
                    <td><code>{displayType}</code></td>
                    <td>{issue.usage_date ? formatDate(issue.usage_date) : '—'}</td>
                    <td>{issue.service_raw || '—'}</td>
                    <td className="action-taken">{issue.action_taken}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
