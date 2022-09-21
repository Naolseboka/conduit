import { RunStatus as RunStatusType } from '../types/index.js';

const STATUS_CONFIG: Record<RunStatusType, { color: string; label: string; dot: string }> = {
  PENDING:   { color: '#64748b', label: 'Pending',   dot: '○' },
  RUNNING:   { color: '#3b82f6', label: 'Running',   dot: '●' },
  COMPLETED: { color: '#22c55e', label: 'Completed', dot: '●' },
  FAILED:    { color: '#ef4444', label: 'Failed',    dot: '●' },
  CANCELLED: { color: '#94a3b8', label: 'Cancelled', dot: '◌' },
};

interface RunStatusProps {
  status: RunStatusType;
  size?: 'sm' | 'md';
}

export function RunStatus({ status, size = 'md' }: RunStatusProps) {
  const config = STATUS_CONFIG[status];
  const fontSize = size === 'sm' ? 11 : 13;

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      fontSize,
      color: config.color,
      fontWeight: 500,
    }}>
      <span style={{ fontSize: size === 'sm' ? 8 : 10 }}>{config.dot}</span>
      {config.label}
    </span>
  );
}

interface RunStatusBadgeProps {
  status: RunStatusType;
}

export function RunStatusBadge({ status }: RunStatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  return (
    <span style={{
      fontSize: 11,
      fontWeight: 600,
      color: config.color,
      background: config.color + '20',
      padding: '2px 8px',
      borderRadius: 4,
    }}>
      {config.label}
    </span>
  );
}
