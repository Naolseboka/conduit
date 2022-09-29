import { useState, useEffect } from 'react';
import { MetricBucket } from '../types/index.js';
import { MetricChart } from '../components/MetricChart.js';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

interface AnalyticsSummary {
  throughput: { runsPerHour: number; runsPerDay: number; totalRuns: number };
  topWorkflows: Array<{ workflowId: string; score: number; successRate: number }>;
  totalRuns: number;
  activeRuns: number;
}

export function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [buckets, setBuckets] = useState<MetricBucket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE}/api/v1/analytics/summary`, { headers: { Authorization: 'Bearer demo_token' } }).then(r => r.json()),
      fetch(`${API_BASE}/api/v1/analytics/runs?granularity=day`, { headers: { Authorization: 'Bearer demo_token' } }).then(r => r.json()),
    ]).then(([sumData, runsData]) => {
      setSummary(sumData);
      setBuckets(runsData.buckets ?? []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const StatCard = ({ label, value, sub }: { label: string; value: string | number; sub?: string }) => (
    <div style={{ background: '#1e2433', border: '1px solid #2d3748', borderRadius: 8, padding: 20 }}>
      <p style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>{label}</p>
      <p style={{ fontSize: 28, fontWeight: 700, color: '#e2e8f0' }}>{value}</p>
      {sub && <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{sub}</p>}
    </div>
  );

  if (loading) return <div style={{ padding: 24, color: '#64748b' }}>Loading analytics...</div>;

  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: '#e2e8f0', marginBottom: 24 }}>Analytics</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 32 }}>
        <StatCard label="Total Runs" value={summary?.totalRuns ?? 0} />
        <StatCard label="Active Runs" value={summary?.activeRuns ?? 0} />
        <StatCard label="Runs / Hour" value={(summary?.throughput.runsPerHour ?? 0).toFixed(1)} />
        <StatCard label="Runs / Day" value={(summary?.throughput.runsPerDay ?? 0).toFixed(0)} />
      </div>

      <div style={{ background: '#1e2433', border: '1px solid #2d3748', borderRadius: 8, padding: 20, marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, color: '#e2e8f0', marginBottom: 16 }}>Daily Run Volume (30 days)</h2>
        <MetricChart buckets={buckets} metric="total" height={140} />
        <div style={{ display: 'flex', gap: 16, marginTop: 12, fontSize: 12, color: '#64748b' }}>
          <span style={{ color: '#3b82f6' }}>■ Total</span>
          <span style={{ color: '#22c55e' }}>■ Completed</span>
          <span style={{ color: '#ef4444' }}>■ Failed</span>
        </div>
      </div>

      {summary?.topWorkflows && summary.topWorkflows.length > 0 && (
        <div style={{ background: '#1e2433', border: '1px solid #2d3748', borderRadius: 8, padding: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, color: '#e2e8f0', marginBottom: 16 }}>Workflow Health Scores</h2>
          {summary.topWorkflows.map(wf => (
            <div key={wf.workflowId} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #2d3748' }}>
              <span style={{ fontSize: 13, color: '#e2e8f0', fontFamily: 'monospace' }}>{wf.workflowId}</span>
              <div style={{ display: 'flex', gap: 24 }}>
                <span style={{ fontSize: 12, color: '#64748b' }}>
                  Success: <strong style={{ color: '#22c55e' }}>{(wf.successRate * 100).toFixed(0)}%</strong>
                </span>
                <span style={{ fontSize: 12, color: '#64748b' }}>
                  Score: <strong style={{ color: wf.score >= 80 ? '#22c55e' : wf.score >= 50 ? '#f59e0b' : '#ef4444' }}>{wf.score}</strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
