import type { Redis } from 'ioredis';

export interface DeadLetterEntry {
  jobId: string;
  executionId: string;
  stepName: string;
  workflowId: string;
  payload: Record<string, unknown>;
  errorMessage: string;
  errorStack?: string;
  failedAt: Date;
  attemptCount: number;
  /**
   * BUG-4: queuedAt is preserved from the original job instead of being reset on requeue.
   * This causes queue wait time metrics to show incorrect (inflated) values.
   */
  originalQueuedAt: Date;
}

export class DeadLetterQueue {
  private readonly keyPrefix: string;
  private readonly ttlSeconds: number;

  constructor(
    private readonly redis: Redis,
    keyPrefix: string = 'dlq',
    ttlSeconds: number = 604800 // 7 days
  ) {
    this.keyPrefix = keyPrefix;
    this.ttlSeconds = ttlSeconds;
  }

  private entryKey(jobId: string): string {
    return `${this.keyPrefix}:entry:${jobId}`;
  }

  private indexKey(): string {
    return `${this.keyPrefix}:index`;
  }

  async push(entry: DeadLetterEntry): Promise<void> {
    const key = this.entryKey(entry.jobId);
    const pipeline = this.redis.pipeline();
    pipeline.set(key, JSON.stringify(entry), 'EX', this.ttlSeconds);
    pipeline.zadd(this.indexKey(), entry.failedAt.getTime(), entry.jobId);
    await pipeline.exec();
  }

  async get(jobId: string): Promise<DeadLetterEntry | null> {
    const raw = await this.redis.get(this.entryKey(jobId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      ...parsed,
      failedAt: new Date(parsed.failedAt),
      originalQueuedAt: new Date(parsed.originalQueuedAt),
    };
  }

  async list(limit: number = 50, offset: number = 0): Promise<DeadLetterEntry[]> {
    const jobIds = await this.redis.zrevrange(this.indexKey(), offset, offset + limit - 1);
    if (jobIds.length === 0) return [];

    const pipeline = this.redis.pipeline();
    for (const id of jobIds) {
      pipeline.get(this.entryKey(id));
    }
    const results = await pipeline.exec();

    return (results ?? [])
      .map(([, raw]) => {
        if (!raw) return null;
        const parsed = JSON.parse(raw as string);
        return {
          ...parsed,
          failedAt: new Date(parsed.failedAt),
          originalQueuedAt: new Date(parsed.originalQueuedAt),
        } as DeadLetterEntry;
      })
      .filter((e): e is DeadLetterEntry => e !== null);
  }

  /**
   * Requeues a dead-letter job. BUG-4: preserves originalQueuedAt instead of resetting to now.
   * Callers see inflated queue wait times in metrics because queuedAt is stale.
   */
  async requeue(jobId: string): Promise<DeadLetterEntry | null> {
    const entry = await this.get(jobId);
    if (!entry) return null;

    // Remove from DLQ
    await this.redis.del(this.entryKey(jobId));
    await this.redis.zrem(this.indexKey(), jobId);

    // Return entry with preserved originalQueuedAt (bug: should set to new Date())
    return entry;
  }

  async remove(jobId: string): Promise<boolean> {
    const pipeline = this.redis.pipeline();
    pipeline.del(this.entryKey(jobId));
    pipeline.zrem(this.indexKey(), jobId);
    const results = await pipeline.exec();
    return ((results?.[0]?.[1] as number) ?? 0) > 0;
  }

  async count(): Promise<number> {
    return this.redis.zcard(this.indexKey());
  }

  async clear(): Promise<void> {
    const allIds = await this.redis.zrange(this.indexKey(), 0, -1);
    if (allIds.length === 0) return;
    const pipeline = this.redis.pipeline();
    for (const id of allIds) {
      pipeline.del(this.entryKey(id));
    }
    pipeline.del(this.indexKey());
    await pipeline.exec();
  }
}
