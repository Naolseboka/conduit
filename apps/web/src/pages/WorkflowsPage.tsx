import React, { useEffect, useState } from 'react';
import { Workflow, PaginatedWorkflows } from '../types/workflow';
import { WorkflowCard } from '../components/WorkflowCard';

const API_KEY = import.meta.env.VITE_API_KEY ?? '';
const API_BASE = import.meta.env.VITE_API_URL ?? '';

export const WorkflowsPage: React.FC = () => {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '20' });
        if (statusFilter) params.set('status', statusFilter);

        const res = await fetch(`${API_BASE}/api/v2/workflows?${params}`, {
          headers: { Authorization: `Bearer ${API_KEY}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: PaginatedWorkflows = await res.json();
        setWorkflows(data.data);
        setTotalPages(data.meta.totalPages);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [page, statusFilter]);

  return (
    <div style={{ padding: '32px 24px', maxWidth: 1400, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, color: '#f1f5f9' }}>Workflows</h1>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: '#64748b' }}>
            Manage your workflow definitions
          </p>
        </div>
        <button style={{
          background: '#4f46e5',
          color: '#fff',
          border: 'none',
          borderRadius: 8,
          padding: '10px 20px',
          fontSize: 14,
          fontWeight: 600,
          cursor: 'pointer',
        }}>
          + New Workflow
        </button>
      </div>

      <div style={{ marginBottom: 20, display: 'flex', gap: 8 }}>
        {['', 'draft', 'active', 'archived'].map(status => (
          <button
            key={status}
            onClick={() => { setStatusFilter(status); setPage(1); }}
            style={{
              background: statusFilter === status ? '#4f46e5' : '#1e293b',
              color: statusFilter === status ? '#fff' : '#94a3b8',
              border: '1px solid',
              borderColor: statusFilter === status ? '#4f46e5' : '#334155',
              borderRadius: 20,
              padding: '6px 16px',
              fontSize: 13,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            {status === '' ? 'All' : status.charAt(0).toUpperCase() + status.slice(1)}
          </button>
        ))}
      </div>

      {error && (
        <div style={{ color: '#fca5a5', marginBottom: 16, fontSize: 14 }}>Error: {error}</div>
      )}

      {loading ? (
        <div style={{ color: '#64748b' }}>Loading...</div>
      ) : workflows.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '64px 24px',
          color: '#64748b',
          background: '#1e293b',
          borderRadius: 12,
          border: '1px dashed #334155',
        }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>⚡</div>
          <div style={{ fontSize: 16, fontWeight: 500 }}>No workflows yet</div>
          <div style={{ fontSize: 14, marginTop: 4 }}>Create your first workflow to get started</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
          {workflows.map(wf => (
            <WorkflowCard key={wf.id} workflow={wf} onClick={() => {}} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 32 }}>
          <button
            disabled={page <= 1}
            onClick={() => setPage(p => p - 1)}
            style={{ background: '#1e293b', color: '#94a3b8', border: '1px solid #334155', borderRadius: 6, padding: '6px 16px', cursor: page <= 1 ? 'not-allowed' : 'pointer' }}
          >
            Previous
          </button>
          <span style={{ color: '#64748b', fontSize: 13, padding: '7px 12px' }}>
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage(p => p + 1)}
            style={{ background: '#1e293b', color: '#94a3b8', border: '1px solid #334155', borderRadius: 6, padding: '6px 16px', cursor: page >= totalPages ? 'not-allowed' : 'pointer' }}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};
