import React, { useEffect, useState } from 'react';
import { Schedule } from '../types/execution';

const API_KEY = import.meta.env.VITE_API_KEY ?? '';
const API_BASE = import.meta.env.VITE_API_URL ?? '';

export const SchedulesPage: React.FC = () => {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/api/v2/schedules`, {
          headers: { Authorization: `Bearer ${API_KEY}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setSchedules(data.data ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const formatNextRun = (nextRunAt?: string): string => {
    if (!nextRunAt) return 'Not scheduled';
    const d = new Date(nextRunAt);
    const diff = d.getTime() - Date.now();
    if (diff < 0) return 'Overdue';
    if (diff < 60000) return 'In < 1 min';
    if (diff < 3600000) return `In ${Math.floor(diff / 60000)} min`;
    if (diff < 86400000) return `In ${Math.floor(diff / 3600000)}h`;
    return d.toLocaleDateString();
  };

  return (
    <div style={{ padding: '32px 24px', maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, color: '#f1f5f9' }}>Schedules</h1>
        <p style={{ margin: '8px 0 0', fontSize: 14, color: '#64748b' }}>
          Cron-based workflow triggers
        </p>
      </div>

      {error && <div style={{ color: '#fca5a5', marginBottom: 16 }}>{error}</div>}

      {loading ? (
        <div style={{ color: '#64748b' }}>Loading...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {schedules.map(sched => (
            <div key={sched.id} style={{
              display: 'grid',
              gridTemplateColumns: '2fr 2fr 1fr 1fr auto',
              gap: 16,
              alignItems: 'center',
              padding: '16px 20px',
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: 10,
            }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#f1f5f9' }}>{sched.name}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{sched.workflowId}</div>
              </div>
              <div>
                <div style={{ fontFamily: 'monospace', fontSize: 13, color: '#a5b4fc' }}>{sched.cronExpression}</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{sched.timezone}</div>
              </div>
              <div style={{ fontSize: 13, color: '#94a3b8' }}>
                {formatNextRun(sched.nextRunAt)}
              </div>
              <div style={{ fontSize: 13, color: sched.lastRunStatus === 'failed' ? '#f87171' : '#94a3b8' }}>
                {sched.lastRunStatus ?? '—'}
              </div>
              <div style={{
                width: 10, height: 10, borderRadius: '50%',
                background: sched.isActive ? '#22c55e' : '#64748b',
              }} title={sched.isActive ? 'Active' : 'Inactive'} />
            </div>
          ))}
          {schedules.length === 0 && (
            <div style={{ textAlign: 'center', padding: 48, color: '#64748b', background: '#1e293b', borderRadius: 12, border: '1px dashed #334155' }}>
              No schedules configured
            </div>
          )}
        </div>
      )}
    </div>
  );
};
