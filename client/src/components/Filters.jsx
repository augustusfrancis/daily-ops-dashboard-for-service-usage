import { formatDate } from '../format';

export default function Filters({ services, service, from, to, onServiceChange, onFromChange, onToChange, onReset }) {
  return (
    <div className="filters">
      <div className="filter-group">
        <label htmlFor="service-filter">Service</label>
        <select 
          id="service-filter"
          value={service || ''} 
          onChange={(e) => onServiceChange(e.target.value || null)}
        >
          <option value="">All services</option>
          {services.map((s) => (
            <option key={s.name} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="from-filter">From</label>
        <input
          id="from-filter"
          type="date"
          value={from || ''}
          onChange={(e) => onFromChange(e.target.value || null)}
        />
      </div>

      <div className="filter-group">
        <label htmlFor="to-filter">To</label>
        <input
          id="to-filter"
          type="date"
          value={to || ''}
          onChange={(e) => onToChange(e.target.value || null)}
        />
      </div>

      <button onClick={onReset} className="btn-secondary">
        Reset
      </button>
    </div>
  );
}
