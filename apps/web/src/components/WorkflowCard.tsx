import React from 'react';
import { Workflow } from '../types/workflow';

interface WorkflowCardProps {
  workflow: Workflow;
  onClick?: () => void;
}

const statusColors: Record<string, { bg: string; text: string; dot: string }> = {
  active: { bg: '#052e16', text: '#4ade80', dot: '#22c55e' },
  draft: { bg: '#1e293b', text: '#94a3b8', dot: '#64748b' },
  archived: { bg: '#27272a', text: '#71717a', dot: '#52525b' },
};

export const WorkflowCard: React.FC<WorkflowCardProps> = ({ workflow, onClick }) => {
  const colors = statusColors[workflow.status] ?? statusColors.draft;
  const updatedAt = new Date(workflow.updatedAt).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });

  return (
    <div
      onClick={onClick}
      style={{
        background: '#1e293b',
        borderRadius: 12,
        padding: '20px 24px',
        cursor: onClick ? 'pointer' : 'default',
        border: '1px solid #334155',
        transition: 'border-color 0.15s ease',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
      onMouseEnter={e => { if (onClick) (e.currentTarget as HTMLDivElement).style.borderColor = '#6366f1'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = '#334155'; }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#f1f5f9' }}>
          {workflow.name}
        </h3>
        <span style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: colors.bg,
          color: colors.text,
          fontSize: 12,
          fontWeight: 500,
          padding: '3px 10px',
          borderRadius: 20,
          whiteSpace: 'nowrap',
        }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: colors.dot, flexShrink: 0 }} />
          {workflow.status}
        </span>
      </div>

      {workflow.description && (
        <p style={{ margin: 0, fontSize: 13, color: '#94a3b8', lineHeight: 1.5 }}>
          {workflow.description}
        </p>
      )}

      <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#64748b', marginTop: 4 }}>
        <span>Updated {updatedAt}</span>
        {workflow.currentVersionId && (
          <span style={{ color: '#818cf8' }}>Has version</span>
        )}
      </div>
    </div>
  );
};
