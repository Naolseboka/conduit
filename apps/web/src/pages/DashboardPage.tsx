import React, { useEffect, useState } from 'react';
import { MetricsPanel } from '../components/MetricsPanel';

interface DashboardMetrics {
  totalExecutions: number;
  completedExecutions: number;
  failedExecutions: number;
  successRate: number;
  avgDurationMs: number;
  p95DurationMs: number;
}

const API_KEY = import.meta.env.VITE_API_KEY ?? '';
const API_BASE = import.meta.env.VITE_API_URL ?? '';

export const DashboardPage: React.FC = () => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v2/analytics/summary?days=30`, {
          headers: { Authorization: `Bearer ${API_KEY}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setMetrics(data.metrics ?? data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load metrics');
      } finally {
        setLoading(false);
      }
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{ padding: '32px 24px', maxWidth: 1400, margin: '0 auto' }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, color: '#f1f5f9' }}>Dashboard</h1>
        <p style={{ margin: '8px 0 0', fontSize: 14, color: '#64748b' }}>
          System overview for the last 30 days
        </p>
      </div>

      {loading && (
        <div style={{ color: '#64748b', fontSize: 14 }}>Loading metrics...</div>
      )}

      {error && (
        <div style={{
          background: '#450a0a',
          border: '1px solid #991b1b',
          borderRadius: 8,
          padding: '12px 16px',
          color: '#fca5a5',
          fontSize: 14,
          marginBottom: 24,
        }}>
          Failed to load metrics: {error}
        </div>
      )}

      {metrics && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
          <MetricsPanel metrics={metrics} periodLabel="Last 30 days" />

          <div style={{ background: '#1e293b', borderRadius: 12, padding: 24, border: '1px solid #334155' }}>
            <h2 style={{ margin: '0 0 16px', fontSize: 18, color: '#f1f5f9', fontWeight: 600 }}>
              Quick Stats
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
              {[
                { label: 'Failure Rate', value: `${((1 - metrics.successRate) * 100).toFixed(2)}%` },
                { label: 'Cancelled', value: String(metrics.totalExecutions - metrics.completedExecutions - metrics.failedExecutions) },
              ].map(({ label, value }) => (
                <div key={label} style={{ padding: '12px 16px', background: '#0f172a', borderRadius: 8 }}>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>{label}</div>
                  <div style={{ fontSize: 18, fontWeight: 600, color: '#e2e8f0' }}>{value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
