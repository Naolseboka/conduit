import React from 'react';

interface MetricCard {
  label: string;
  value: string | number;
  subtext?: string;
  trend?: 'up' | 'down' | 'stable';
  highlight?: boolean;
}

interface MetricsPanelProps {
  metrics: {
    totalExecutions: number;
    completedExecutions: number;
    failedExecutions: number;
    successRate: number;
    avgDurationMs: number;
    p95DurationMs: number;
  };
  periodLabel?: string;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${((ms % 60000) / 1000).toFixed(0)}s`;
}

function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

export const MetricsPanel: React.FC<MetricsPanelProps> = ({ metrics, periodLabel = 'Last 30 days' }) => {
  const cards: MetricCard[] = [
    {
      label: 'Total Executions',
      value: metrics.totalExecutions.toLocaleString(),
      subtext: periodLabel,
    },
    {
      label: 'Success Rate',
      value: formatPercent(metrics.successRate),
      subtext: `${metrics.completedExecutions} completed`,
      highlight: metrics.successRate >= 0.95,
    },
    {
      label: 'Failed',
      value: metrics.failedExecutions.toLocaleString(),
      subtext: formatPercent(1 - metrics.successRate) + ' failure rate',
      trend: metrics.failedExecutions > 0 ? 'down' : 'stable',
    },
    {
      label: 'Avg Duration',
      value: formatDuration(metrics.avgDurationMs),
      subtext: `p95: ${formatDuration(metrics.p95DurationMs)}`,
    },
  ];

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
      gap: 16,
    }}>
      {cards.map((card) => (
        <div key={card.label} style={{
          background: '#1e293b',
          borderRadius: 12,
          padding: '18px 20px',
          border: `1px solid ${card.highlight ? '#4f46e5' : '#334155'}`,
        }}>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 500 }}>
            {card.label}
          </div>
          <div style={{ fontSize: 26, fontWeight: 700, color: card.highlight ? '#818cf8' : '#f1f5f9', lineHeight: 1.1 }}>
            {card.value}
          </div>
          {card.subtext && (
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>
              {card.subtext}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
