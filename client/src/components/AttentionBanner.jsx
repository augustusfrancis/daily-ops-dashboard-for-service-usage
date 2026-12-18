export default function AttentionBanner({ stats, loading, error, onServiceClick }) {
  if (loading) {
    return <div className="banner banner-loading">Loading service status...</div>;
  }

  if (error) {
    return <div className="banner banner-error">Could not load service status</div>;
  }

  // Check if no data (empty array from out-of-range dates)
  if (stats && stats.length === 0) {
    return null; // Don't show banner when no data - the cards will show the message
  }

  const flaggedServices = stats?.filter(s => s.getting_worse?.flag) || [];

  if (flaggedServices.length === 0) {
    return <div className="banner banner-ok">✓ No services getting worse</div>;
  }

  return (
    <div className="banner banner-warning">
      <strong>⚠ Needs attention: </strong>
      {flaggedServices.map((s, idx) => (
        <span key={s.service}>
          {idx > 0 && ', '}
          <button 
            className="service-link" 
            onClick={() => onServiceClick(s.service)}
            title="Click to filter by this service"
          >
            {s.service}
          </button>
          {' '}
          ({s.getting_worse.reasons.join('; ')})
        </span>
      ))}
    </div>
  );
}
