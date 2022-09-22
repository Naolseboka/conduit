import React from 'react';
import { Execution, ExecutionJob } from '../types/execution';

interface ExecutionTimelineProps {
  execution: Execution;
  jobs?: ExecutionJob[];
}

const statusColors: Record<string, string> = {
  pending: '#94a3b8',
  queued: '#f59e0b',
  running: '#3b82f6',
  completed: '#22c55e',
  failed: '#ef4444',
  cancelled: '#71717a',
  skipped: '#64748b',
};

function formatDuration(ms?: number): string {
  if (!ms) return '—';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

export const ExecutionTimeline: React.FC<ExecutionTimelineProps> = ({ execution, jobs = [] }) => {
  const startTime = execution.startedAt ? new Date(execution.startedAt) : null;
  const endTime = execution.completedAt ? new Date(execution.completedAt) : null;
  const totalDuration = execution.durationMs;

  return (
    <div style={{ fontFamily: 'inherit' }}>
      <div style={{
        background: '#1e293b',
        borderRadius: 12,
        padding: 20,
        border: '1px solid #334155',
        marginBottom: 16,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 15, color: '#f1f5f9', fontWeight: 600 }}>
            Execution {execution.id.slice(-8)}
          </h3>
          <span style={{
            color: statusColors[execution.status] ?? '#94a3b8',
            fontSize: 13,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}>
            {execution.status}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {[
            { label: 'Triggered By', value: execution.triggeredBy },
            { label: 'Duration', value: formatDuration(totalDuration) },
            { label: 'Retry Count', value: String(execution.retryCount) },
          ].map(({ label, value }) => (
            <div key={label} style={{ padding: '10px 14px', background: '#0f172a', borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
              <div style={{ fontSize: 14, color: '#e2e8f0', fontWeight: 500 }}>{value}</div>
            </div>
          ))}
        </div>
      </div>

      {jobs.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {jobs.map((job, idx) => (
            <div key={job.id} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 16px',
              background: '#1e293b',
              borderRadius: 8,
              border: '1px solid #334155',
            }}>
              <div style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: statusColors[job.status] ?? '#94a3b8',
                flexShrink: 0,
              }} />
              <div style={{ flex: 1 }}>
                <span style={{ fontSize: 13, color: '#e2e8f0', fontWeight: 500 }}>{job.stepName}</span>
                {job.errorMessage && (
                  <span style={{ fontSize: 12, color: '#f87171', marginLeft: 8 }}>— {job.errorMessage}</span>
                )}
              </div>
              <span style={{ fontSize: 12, color: '#64748b' }}>
                attempt {job.attemptNumber}/{job.maxAttempts}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
