import type { Redis } from 'ioredis';

export interface QueueSnapshot {
  queueName: string;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
  deadLettered: number;
  recordedAt: Date;
}

export interface ThroughputWindow {
  queueName: string;
  windowMinutes: number;
  completedCount: number;
  failedCount: number;
  throughputPerMinute: number;
  errorRate: number;
}

export class QueueMetrics {
  private readonly keyPrefix: string;

  constructor(
    private readonly redis: Redis,
    keyPrefix: string = 'qmetrics'
  ) {
    this.keyPrefix = keyPrefix;
  }

  private snapshotKey(queueName: string): string {
    return `${this.keyPrefix}:snapshot:${queueName}`;
  }

  private throughputKey(queueName: string): string {
    return `${this.keyPrefix}:throughput:${queueName}`;
  }

  async recordSnapshot(snapshot: QueueSnapshot): Promise<void> {
    const key = this.snapshotKey(snapshot.queueName);
    await this.redis.setex(key, 300, JSON.stringify({
      ...snapshot,
      recordedAt: snapshot.recordedAt.toISOString(),
    }));

    // Track throughput in a time-series sorted set (score = timestamp)
    const ts = snapshot.recordedAt.getTime();
    await this.redis.zadd(this.throughputKey(snapshot.queueName), ts, JSON.stringify({
      completed: snapshot.completed,
      failed: snapshot.failed,
      ts,
    }));

    // Trim old throughput data (keep last 2 hours)
    const cutoff = ts - 2 * 60 * 60 * 1000;
    await this.redis.zremrangebyscore(this.throughputKey(snapshot.queueName), '-inf', cutoff);
  }

  async getLatestSnapshot(queueName: string): Promise<QueueSnapshot | null> {
    const raw = await this.redis.get(this.snapshotKey(queueName));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return { ...parsed, recordedAt: new Date(parsed.recordedAt) };
  }

  async getThroughputWindow(queueName: string, windowMinutes: number = 15): Promise<ThroughputWindow> {
    const now = Date.now();
    const windowStart = now - windowMinutes * 60 * 1000;

    const entries = await this.redis.zrangebyscore(
      this.throughputKey(queueName),
      windowStart,
      now
    );

    let completedCount = 0;
    let failedCount = 0;

    for (const raw of entries) {
      try {
        const entry = JSON.parse(raw);
        completedCount += entry.completed ?? 0;
        failedCount += entry.failed ?? 0;
      } catch {
        // skip malformed entries
      }
    }

    const total = completedCount + failedCount;
    return {
      queueName,
      windowMinutes,
      completedCount,
      failedCount,
      throughputPerMinute: completedCount / windowMinutes,
      errorRate: total > 0 ? failedCount / total : 0,
    };
  }

  async getAllQueueNames(): Promise<string[]> {
    const keys = await this.redis.keys(`${this.keyPrefix}:snapshot:*`);
    return keys.map(k => k.replace(`${this.keyPrefix}:snapshot:`, ''));
  }
}
