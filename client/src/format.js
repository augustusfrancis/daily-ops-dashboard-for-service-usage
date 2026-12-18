/**
 * Formatting utilities for displaying metrics
 * Null/undefined values always display as "—"
 */

export function formatPercent(value, decimals = 2) {
  if (value === null || value === undefined || isNaN(value)) {
    return '—';
  }
  return `${(value * 100).toFixed(decimals)}%`;
}

export function formatCurrency(value, decimals = 2) {
  if (value === null || value === undefined || isNaN(value)) {
    return '—';
  }
  return `$${value.toFixed(decimals)}`;
}

export function formatNumber(value, decimals = 0) {
  if (value === null || value === undefined || isNaN(value)) {
    return '—';
  }
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatDate(dateString) {
  if (!dateString) return '—';
  
  try {
    const date = new Date(dateString + 'T00:00:00'); // Avoid timezone issues
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return dateString;
  }
}

export function formatDateRange(from, to) {
  if (!from || !to) return '';
  
  try {
    const fromDate = new Date(from + 'T00:00:00');
    const toDate = new Date(to + 'T00:00:00');
    const fromStr = fromDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const toStr = toDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${fromStr} – ${toStr}`;
  } catch {
    return `${from} – ${to}`;
  }
}

export function formatChange(value) {
  if (value === null || value === undefined || isNaN(value)) {
    return { text: '—', arrow: '', className: '' };
  }
  
  const percent = (value * 100).toFixed(1);
  const isIncrease = value > 0;
  const isDecrease = value < 0;
  
  return {
    text: `${Math.abs(parseFloat(percent))}%`,
    arrow: isIncrease ? '↑' : isDecrease ? '↓' : '→',
    className: isIncrease ? 'change-bad' : isDecrease ? 'change-good' : 'change-neutral',
  };
}
