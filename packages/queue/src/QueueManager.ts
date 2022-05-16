import { Redis } from 'ioredis';
import { JobQueue, QueueJobPayload, EnqueueOptions } from './JobQueue';
import { DeadLetterQueue, DeadLetterEntry } from './DeadLetterQueue';
import { QueueMetrics } from './QueueMetrics';

export interface QueueItem {
  id: string;
  runId: string;
  data: {
    payload: Record<string, unknown>;
    [key: string]: unknown;
  };
}

export interface QueueManagerConfig {
  redisUrl: string;
  defaultQueueName?: string;
  deadLetterTtlSeconds?: number;
  metricsKeyPrefix?: string;
  prefix?: string;
  pollTimeoutMs?: number;
}

export class QueueManager {
  private readonly redis: Redis;
  private readonly queues: Map<string, JobQueue> = new Map();
  private readonly dlq: DeadLetterQueue;
  private readonly metrics: QueueMetrics;
  private readonly defaultQueueName: string;
  private readonly prefix: string;

  constructor(config: QueueManagerConfig) {
    this.redis = new Redis(config.redisUrl, { maxRetriesPerRequest: null, lazyConnect: true });
    this.defaultQueueName = config.defaultQueueName ?? 'conduit:jobs';
    this.prefix = config.prefix ?? 'conduit:queue';
    this.dlq = new DeadLetterQueue(this.redis, 'conduit:dlq', config.deadLetterTtlSeconds);
    this.metrics = new QueueMetrics(this.redis, config.metricsKeyPrefix);
  }

  async connect(): Promise<void> {
    if (this.redis.status === 'wait') {
      await this.redis.connect();
    }
    await this.redis.ping();
  }

  isConnected(): boolean {
    return this.redis.status === 'ready';
  }

  async enqueueRun(item: QueueItem): Promise<void> {
    await this.redis.rpush(this.pendingKey(), JSON.stringify(item));
  }

  private pendingKey(): string {
    return `${this.prefix}:pending`;
  }

  private processingKey(itemId: string): string {
    return `${this.prefix}:processing:${itemId}`;
  }

  async dequeue(timeoutSeconds: number): Promise<QueueItem | null> {
    const result = await this.redis.blpop(this.pendingKey(), timeoutSeconds);
    if (!result) return null;

    const item = JSON.parse(result[1]) as QueueItem;
    await this.redis.set(this.processingKey(item.id), result[1], 'EX', 3600);
    return item;
  }

  async acknowledge(itemId: string): Promise<void> {
    await this.redis.del(this.processingKey(itemId));
  }

  async nack(item: QueueItem): Promise<void> {
    await this.redis.del(this.processingKey(item.id));
    await this.redis.rpush(this.pendingKey(), JSON.stringify(item));
  }

  getQueue(name?: string): JobQueue {
    const queueName = name ?? this.defaultQueueName;
    if (!this.queues.has(queueName)) {
      const q = new JobQueue(queueName, this.redis);
      this.queues.set(queueName, q);
    }
    return this.queues.get(queueName)!;
  }

  async enqueue(payload: QueueJobPayload, opts?: EnqueueOptions, queueName?: string): Promise<string> {
    return this.getQueue(queueName).enqueue(payload, opts);
  }

  async enqueueBatch(
    items: Array<{ payload: QueueJobPayload; opts?: EnqueueOptions }>,
    queueName?: string
  ): Promise<string[]> {
    return this.getQueue(queueName).enqueueBatch(items);
  }

  async moveToDeadLetter(entry: DeadLetterEntry): Promise<void> {
    await this.dlq.push(entry);
  }

  /**
   * Requeues a dead-letter job back to the main queue.
   * BUG-4: the returned entry still carries the original queuedAt timestamp.
   * The caller must reset queuedAt — but since this is an internal detail,
   * it's easy to miss, causing queue wait time metrics to show inflated values.
   */
  async requeueDeadLetter(
    jobId: string,
    queueName?: string
  ): Promise<{ payload: QueueJobPayload; originalQueuedAt: Date } | null> {
    const entry = await this.dlq.requeue(jobId);
    if (!entry) return null;

    const payload: QueueJobPayload = {
      jobId: entry.jobId,
      executionId: entry.executionId,
      stepName: entry.stepName,
      workflowId: entry.workflowId,
      workerPoolId: (entry.payload['workerPoolId'] as string) ?? 'default',
      input: entry.payload,
      attemptNumber: entry.attemptCount,
      maxAttempts: (entry.payload['maxAttempts'] as number) ?? 3,
      retryDelayMs: 0,
    };

    await this.getQueue(queueName).enqueue(payload, { jobId });

    return { payload, originalQueuedAt: entry.originalQueuedAt };
  }

  async listDeadLetters(limit?: number): Promise<DeadLetterEntry[]> {
    return this.dlq.list(limit);
  }

  async getMetrics(queueName?: string) {
    return this.metrics.getLatestSnapshot(queueName ?? this.defaultQueueName);
  }

  async close(): Promise<void> {
    const closePromises = Array.from(this.queues.values()).map(q => q.close());
    await Promise.all(closePromises);
    await this.redis.quit();
  }
}
