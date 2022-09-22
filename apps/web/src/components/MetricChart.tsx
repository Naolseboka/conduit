import { MetricBucket } from '../types/index.js';

interface MetricChartProps {
  buckets: MetricBucket[];
  metric: 'total' | 'completed' | 'failed';
  height?: number;
}

export function MetricChart({ buckets, metric, height = 120 }: MetricChartProps) {
  if (buckets.length === 0) {
    return (
      <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: 13 }}>
        No data available
      </div>
    );
  }

  const values = buckets.map(b => b[metric]);
  const maxVal = Math.max(...values, 1);

  const COLORS = { total: '#3b82f6', completed: '#22c55e', failed: '#ef4444' };
  const barColor = COLORS[metric];

  return (
    <div style={{ height, display: 'flex', alignItems: 'flex-end', gap: 3, padding: '0 4px' }}>
      {buckets.map((bucket, i) => {
        const val = bucket[metric];
        const barHeight = Math.max(2, (val / maxVal) * (height - 24));
        return (
          <div
            key={i}
            title={`${bucket.label}: ${val}`}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <div style={{
              width: '100%',
              height: barHeight,
              background: barColor,
              borderRadius: '2px 2px 0 0',
              opacity: 0.85,
              minHeight: 2,
            }} />
          </div>
        );
      })}
    </div>
  );
}
