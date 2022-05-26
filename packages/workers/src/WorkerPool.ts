import { Worker as BullWorker, WorkerOptions } from 'bullmq';
import { WorkerRegistry } from './WorkerRegistry';
import { StepExecutor } from './StepExecutor';
import { RetryHandler } from './RetryHandler';
import { QueueJobPayload } from '@conduit/queue';
import type { Redis } from 'ioredis';

export interface WorkerPoolConfig {
  poolId: string;
  queueName: string;
  concurrency?: number;
  staleWorkerThresholdMs?: number;
  heartbeatIntervalMs?: number;
}

export interface JobProcessingResult {
  jobId: string;
  success: boolean;
  output?: Record<string, unknown>;
  errorMessage?: string;
  durationMs: number;
}

export class WorkerPool {
  private bullWorkers: BullWorker[] = [];
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private readonly registry: WorkerRegistry;
  private readonly retryHandler: RetryHandler;

  constructor(
    private readonly config: WorkerPoolConfig,
    private readonly stepExecutor: StepExecutor,
    private readonly redis: Redis,
    registry?: WorkerRegistry
  ) {
    this.registry = registry ?? new WorkerRegistry();
    this.retryHandler = new RetryHandler();
  }

  start(): void {
    const workerCount = this.config.concurrency ?? 2;

    for (let i = 0; i < workerCount; i++) {
      const registeredWorker = this.registry.register({
        poolId: this.config.poolId,
        maxConcurrency: 1,
      });

      const bullWorker = new BullWorker(
        this.config.queueName,
        async (job) => {
          const payload = job.data as QueueJobPayload;
          const startedAt = Date.now();

          try {
            registeredWorker.assignJob(payload.jobId);
            // Step execution would happen here via StepExecutor
            const output = { processed: true, stepName: payload.stepName };
            registeredWorker.releaseJob(true);
            return output;
          } catch (err) {
            registeredWorker.releaseJob(false);
            throw err;
          }
        },
        {
          connection: this.redis,
          concurrency: 1,
        } as WorkerOptions
      );

      this.bullWorkers.push(bullWorker);
    }

    this.startHeartbeat();
  }

  private startHeartbeat(): void {
    const intervalMs = this.config.heartbeatIntervalMs ?? 10_000;
    this.heartbeatTimer = setInterval(() => {
      const workers = this.registry.getWorkersByPool(this.config.poolId);
      for (const w of workers) {
        this.registry.heartbeat(w.id);
      }

      // Prune stale workers
      const staleThreshold = this.config.staleWorkerThresholdMs ?? 30_000;
      this.registry.pruneStale(staleThreshold);
    }, intervalMs);
  }

  async drain(): Promise<void> {
    const workers = this.registry.getWorkersByPool(this.config.poolId);
    for (const w of workers) {
      w.drain();
    }

    // Wait for active jobs to complete (simplified)
    await Promise.all(this.bullWorkers.map(w => w.close()));
  }

  async stop(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    await Promise.all(this.bullWorkers.map(w => w.close()));
  }

  getStats() {
    return this.registry.getPoolStats(this.config.poolId);
  }
}
