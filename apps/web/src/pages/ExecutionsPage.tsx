import React, { useEffect, useState } from 'react';
import { Execution } from '../types/execution';
import { ExecutionTimeline } from '../components/ExecutionTimeline';

const API_KEY = import.meta.env.VITE_API_KEY ?? '';
const API_BASE = import.meta.env.VITE_API_URL ?? '';

const statusBadgeColors: Record<string, string> = {
  pending: '#f59e0b',
  running: '#3b82f6',
  completed: '#22c55e',
  failed: '#ef4444',
  cancelled: '#71717a',
};

export const ExecutionsPage: React.FC = () => {
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [selected, setSelected] = useState<Execution | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ limit: '50' });
        if (statusFilter) params.set('status', statusFilter);
        const res = await fetch(`${API_BASE}/api/v2/executions?${params}`, {
          headers: { Authorization: `Bearer ${API_KEY}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setExecutions(data.data ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
      } finally {
        setLoading(false);
      }
    };

    load();
    const interval = setInterval(load, 10_000);
    return () => clearInterval(interval);
  }, [statusFilter]);

  return (
    <div style={{ padding: '32px 24px', maxWidth: 1400, margin: '0 auto', display: 'flex', gap: 24 }}>
      <div style={{ flex: 1 }}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, color: '#f1f5f9' }}>Executions</h1>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: '#64748b' }}>Live execution history</p>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {['', 'running', 'pending', 'completed', 'failed', 'cancelled'].map(s => (
            <button key={s} onClick={() => setStatusFilter(s)} style={{
              background: statusFilter === s ? '#4f46e5' : '#1e293b',
              color: statusFilter === s ? '#fff' : '#94a3b8',
              border: '1px solid',
              borderColor: statusFilter === s ? '#4f46e5' : '#334155',
              borderRadius: 20,
              padding: '5px 14px',
              fontSize: 12,
              cursor: 'pointer',
            }}>
              {s === '' ? 'All' : s}
            </button>
          ))}
        </div>

        {error && <div style={{ color: '#fca5a5', marginBottom: 12 }}>{error}</div>}

        {loading ? (
          <div style={{ color: '#64748b' }}>Loading executions...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {executions.map(exec => (
              <div
                key={exec.id}
                onClick={() => setSelected(exec)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 16px',
                  background: selected?.id === exec.id ? '#1e3a5f' : '#1e293b',
                  border: '1px solid',
                  borderColor: selected?.id === exec.id ? '#3b82f6' : '#334155',
                  borderRadius: 8,
                  cursor: 'pointer',
                }}
              >
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: statusBadgeColors[exec.status] ?? '#94a3b8', flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, color: '#e2e8f0', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {exec.workflowId}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                    {new Date(exec.createdAt).toLocaleString()} · {exec.triggeredBy}
                  </div>
                </div>
                <span style={{ fontSize: 12, color: statusBadgeColors[exec.status], fontWeight: 500 }}>
                  {exec.status}
                </span>
              </div>
            ))}
            {executions.length === 0 && (
              <div style={{ textAlign: 'center', padding: 40, color: '#64748b' }}>No executions found</div>
            )}
          </div>
        )}
      </div>

      {selected && (
        <div style={{ width: 420, flexShrink: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ margin: 0, fontSize: 18, color: '#f1f5f9' }}>Details</h2>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: 20, lineHeight: 1 }}>×</button>
          </div>
          <ExecutionTimeline execution={selected} />
        </div>
      )}
    </div>
  );
};
