import { useState, useEffect } from 'react';
import { WorkflowRun } from '../types/index.js';
import { RunStatusBadge } from '../components/RunStatus.js';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export function RunsPage() {
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/api/v1/runs`, {
      headers: { Authorization: 'Bearer demo_token' },
    })
      .then(r => r.json())
      .then(data => { setRuns(data.data ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const formatDuration = (run: WorkflowRun): string => {
    if (!run.startedAt || !run.completedAt) return '—';
    const ms = new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime();
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
  };

  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: '#e2e8f0', marginBottom: 24 }}>
        Workflow Runs
      </h1>

      {loading ? (
        <p style={{ color: '#64748b' }}>Loading runs...</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #2d3748' }}>
                {['Run ID', 'Workflow', 'Status', 'Trigger', 'Duration', 'Started'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', textAlign: 'left', color: '#64748b', fontWeight: 600 }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {runs.map(run => (
                <tr key={run.id} style={{ borderBottom: '1px solid #1e2433' }}>
                  <td style={{ padding: '10px 12px', color: '#94a3b8', fontFamily: 'monospace', fontSize: 11 }}>
                    {run.id.slice(0, 12)}...
                  </td>
                  <td style={{ padding: '10px 12px', color: '#e2e8f0' }}>
                    {run.workflow?.name ?? run.workflowId}
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    <RunStatusBadge status={run.status} />
                  </td>
                  <td style={{ padding: '10px 12px', color: '#64748b' }}>{run.triggeredBy}</td>
                  <td style={{ padding: '10px 12px', color: '#94a3b8', fontFamily: 'monospace' }}>
                    {formatDuration(run)}
                  </td>
                  <td style={{ padding: '10px 12px', color: '#64748b', fontSize: 11 }}>
                    {run.startedAt ? new Date(run.startedAt).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
              {runs.length === 0 && (
                <tr><td colSpan={6} style={{ padding: 24, color: '#64748b', textAlign: 'center' }}>No runs found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
