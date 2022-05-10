import { Queue, QueueOptions, JobsOptions } from 'bullmq';
import type { Redis } from 'ioredis';

export interface QueueJobPayload {
  jobId: string;
  executionId: string;
  stepName: string;
  workflowId: string;
  workerPoolId: string;
  input: Record<string, unknown>;
  attemptNumber: number;
  maxAttempts: number;
  retryDelayMs: number;
}

export interface EnqueueOptions {
  priority?: number;
  delayMs?: number;
  jobId?: string;
  attempts?: number;
  backoff?: {
    type: 'exponential' | 'fixed';
    delay: number;
  };
}

export class JobQueue {
  private readonly queue: Queue;
  private readonly queueName: string;

  constructor(queueName: string, connection: Redis, options?: Partial<QueueOptions>) {
    this.queueName = queueName;
    this.queue = new Queue(queueName, {
      connection: connection as never,
      defaultJobOptions: {
        removeOnComplete: { count: 1000 },
        removeOnFail: { count: 5000 },
      },
      ...options,
    });
  }

  async enqueue(payload: QueueJobPayload, opts?: EnqueueOptions): Promise<string> {
    const jobOptions: JobsOptions = {
      priority: opts?.priority,
      delay: opts?.delayMs,
      jobId: opts?.jobId ?? payload.jobId,
      attempts: opts?.attempts ?? payload.maxAttempts,
      backoff: opts?.backoff,
    };

    const job = await this.queue.add('execute-step', payload, jobOptions);
    return job.id ?? payload.jobId;
  }

  async enqueueBatch(items: Array<{ payload: QueueJobPayload; opts?: EnqueueOptions }>): Promise<string[]> {
    const jobs = await this.queue.addBulk(
      items.map(({ payload, opts }) => ({
        name: 'execute-step',
        data: payload,
        opts: {
          priority: opts?.priority,
          delay: opts?.delayMs,
          jobId: opts?.jobId ?? payload.jobId,
          attempts: opts?.attempts ?? payload.maxAttempts,
          backoff: opts?.backoff,
        },
      }))
    );
    return jobs.map((j, i) => j.id ?? items[i].payload.jobId);
  }

  async removeJob(jobId: string): Promise<boolean> {
    const job = await this.queue.getJob(jobId);
    if (!job) return false;
    await job.remove();
    return true;
  }

  async getJobCounts(): Promise<Record<string, number>> {
    return this.queue.getJobCounts('active', 'waiting', 'completed', 'failed', 'delayed', 'paused');
  }

  async pause(): Promise<void> {
    await this.queue.pause();
  }

  async resume(): Promise<void> {
    await this.queue.resume();
  }

  async drain(): Promise<void> {
    await this.queue.drain();
  }

  async obliterate(): Promise<void> {
    await this.queue.obliterate({ force: true });
  }

  getName(): string {
    return this.queueName;
  }

  async close(): Promise<void> {
    await this.queue.close();
  }

  getInternalQueue(): Queue {
    return this.queue;
  }
}
