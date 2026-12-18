import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchServices, fetchSummary, fetchServicesStats, fetchUsage, fetchDataQuality } from './api';
import { formatDateRange } from './format';
import Filters from './components/Filters';
import AttentionBanner from './components/AttentionBanner';
import MetricCards from './components/MetricCards';
import ServiceTable from './components/ServiceTable';
import TrendChart from './components/TrendChart';
import DataNotes from './components/DataNotes';
import './App.css';

function App() {
  // Filter state
  const [service, setService] = useState(null);
  const [from, setFrom] = useState(''); // Empty string, not null, to avoid controlled/uncontrolled warning
  const [to, setTo] = useState('');
  const [defaultRange, setDefaultRange] = useState(null);

  // Data state
  const [services, setServices] = useState([]);
  const [summary, setSummary] = useState(null);
  const [stats, setStats] = useState(null);
  const [usage, setUsage] = useState(null);
  const [dataQuality, setDataQuality] = useState(null);

  // Loading/error state
  const [servicesLoading, setServicesLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState(null);
  const [usageLoading, setUsageLoading] = useState(true);
  const [usageError, setUsageError] = useState(null);
  const [dataQualityLoading, setDataQualityLoading] = useState(true);

  // AbortControllers for race condition prevention
  const summaryAbortRef = useRef(null);
  const statsAbortRef = useRef(null);
  const usageAbortRef = useRef(null);

  // Load services list (once)
  useEffect(() => {
    const controller = new AbortController();
    
    fetchServices(controller.signal)
      .then(data => setServices(data))
      .catch(err => {
        if (err.name !== 'AbortError') {
          console.error('Failed to load services:', err);
        }
      })
      .finally(() => setServicesLoading(false));

    return () => controller.abort();
  }, []);

  // Load data quality (once)
  useEffect(() => {
    const controller = new AbortController();
    
    fetchDataQuality(controller.signal)
      .then(data => setDataQuality(data))
      .catch(err => {
        if (err.name !== 'AbortError') {
          console.error('Failed to load data quality:', err);
        }
      })
      .finally(() => setDataQualityLoading(false));

    return () => controller.abort();
  }, []);

  // Load summary (depends on filters)
  const loadSummary = useCallback(() => {
    // Cancel previous request
    if (summaryAbortRef.current) {
      summaryAbortRef.current.abort();
    }

    const controller = new AbortController();
    summaryAbortRef.current = controller;

    setSummaryLoading(true);
    setSummaryError(null);

    fetchSummary({ service, from, to }, controller.signal)
      .then(data => {
        setSummary(data);
        // Set default range from first summary response
        if (!defaultRange && data.range) {
          setDefaultRange(data.range);
          // Set initial from/to only if they're empty strings
          if (from === '') setFrom(data.range.from);
          if (to === '') setTo(data.range.to);
        }
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setSummaryError(err);
        }
      })
      .finally(() => setSummaryLoading(false));
  }, [service, from, to, defaultRange]);

  // Load stats (depends on filters)
  const loadStats = useCallback(() => {
    if (statsAbortRef.current) {
      statsAbortRef.current.abort();
    }

    const controller = new AbortController();
    statsAbortRef.current = controller;

    setStatsLoading(true);
    setStatsError(null);

    fetchServicesStats({ service, from, to }, controller.signal)
      .then(data => setStats(data))
      .catch(err => {
        if (err.name !== 'AbortError') {
          setStatsError(err);
        }
      })
      .finally(() => setStatsLoading(false));
  }, [service, from, to]);

  // Load usage (depends on filters)
  const loadUsage = useCallback(() => {
    if (usageAbortRef.current) {
      usageAbortRef.current.abort();
    }

    const controller = new AbortController();
    usageAbortRef.current = controller;

    setUsageLoading(true);
    setUsageError(null);

    fetchUsage({ service, from, to }, controller.signal)
      .then(data => setUsage(data))
      .catch(err => {
        if (err.name !== 'AbortError') {
          setUsageError(err);
        }
      })
      .finally(() => setUsageLoading(false));
  }, [service, from, to]);

  // Reload data when filters change
  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadUsage();
  }, [loadUsage]);

  const handleReset = () => {
    setService(null);
    if (defaultRange) {
      setFrom(defaultRange.from);
      setTo(defaultRange.to);
    }
  };

  const handleServiceClick = (serviceName) => {
    setService(serviceName);
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>Service Health Dashboard</h1>
        {/* Show current filter dates, or fall back to summary range */}
        {((from && to) || summary?.range) && (
          <div className="date-range">
            {formatDateRange(
              from || summary?.range?.from, 
              to || summary?.range?.to
            )}
          </div>
        )}
      </header>

      <main className="app-main">
        <Filters
          services={services}
          service={service}
          from={from}
          to={to}
          onServiceChange={setService}
          onFromChange={setFrom}
          onToChange={setTo}
          onReset={handleReset}
        />

        <AttentionBanner
          stats={stats}
          loading={statsLoading}
          error={statsError}
          onServiceClick={handleServiceClick}
        />

        <MetricCards
          summary={summary}
          loading={summaryLoading}
          error={summaryError}
        />

        <ServiceTable
          stats={stats}
          loading={statsLoading}
          error={statsError}
          onRetry={loadStats}
          onServiceClick={handleServiceClick}
        />

        <TrendChart
          usage={usage}
          loading={usageLoading}
          error={usageError}
          onRetry={loadUsage}
          selectedService={service}
        />

        <DataNotes
          dataQuality={dataQuality}
          loading={dataQualityLoading}
        />
      </main>
    </div>
  );
}

export default App;
