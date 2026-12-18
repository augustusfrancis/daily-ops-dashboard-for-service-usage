/**
 * API client helpers for the service dashboard
 * All functions throw readable errors on non-OK responses
 */

async function fetchJSON(url, signal) {
  const response = await fetch(url, { signal });
  
  if (!response.ok) {
    // Try to get server error message
    let errorMessage = `HTTP ${response.status}`;
    try {
      const data = await response.json();
      if (data.error) {
        errorMessage = data.error;
      }
    } catch {
      // Couldn't parse error, use status
    }
    throw new Error(errorMessage);
  }
  
  return response.json();
}

export async function fetchServices(signal) {
  return fetchJSON('/api/services', signal);
}

export async function fetchSummary(params, signal) {
  const query = new URLSearchParams();
  if (params.service) query.append('service', params.service);
  if (params.from) query.append('from', params.from);
  if (params.to) query.append('to', params.to);
  
  const url = `/api/summary${query.toString() ? '?' + query.toString() : ''}`;
  return fetchJSON(url, signal);
}

export async function fetchServicesStats(params, signal) {
  const query = new URLSearchParams();
  if (params.service) query.append('service', params.service);
  if (params.from) query.append('from', params.from);
  if (params.to) query.append('to', params.to);
  
  const url = `/api/services/stats${query.toString() ? '?' + query.toString() : ''}`;
  return fetchJSON(url, signal);
}

export async function fetchUsage(params, signal) {
  const query = new URLSearchParams();
  if (params.service) query.append('service', params.service);
  if (params.from) query.append('from', params.from);
  if (params.to) query.append('to', params.to);
  
  const url = `/api/usage${query.toString() ? '?' + query.toString() : ''}`;
  return fetchJSON(url, signal);
}

export async function fetchDataQuality(signal) {
  return fetchJSON('/api/data-quality', signal);
}
