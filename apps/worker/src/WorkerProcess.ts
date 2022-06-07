import { EventEmitter } from 'events';
import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import { QueueManager, QueueItem } from '@conduit/queue';
import { StepExecutor, registerDefaultHandlers } from './StepExecutor.js';
import { RetryManager } from './RetryManager.js';

export interface WorkerConfig {
  workerId: string;
  workerName: string;
  hostname: string;
  organizationId: string;
  concurrency: number;
  heartbeatIntervalMs: number;
  staleTtlMs: number;
  queuePollTimeoutMs: number;
}

/**
 * Main worker process orchestrator.
 * Polls the queue, executes workflow steps, and manages worker lifecycle.
 *
 * Worker registration persists to the database on startup.
 * Deregistration (status → OFFLINE) happens on graceful shutdown via SIGTERM.
 *
 * BUG (TASK-015): SIGKILL (kill -9) cannot be caught — process dies without
 * updating the worker status to OFFLINE. The stale worker cleanup interval
 * is set to 30 minutes (STALE_TTL_MS default), meaning for up to 30 minutes
 * the scheduler may still try to assign work to a dead worker.
 *
 * Fix: reduce STALE_TTL_MS to match heartbeat interval * 3, or use a
 * TTL-based Redis key for worker liveness that auto-expires.
 */
export class WorkerProcess extends EventEmitter {
  private _running = false;
  private _activeJobs = 0;
  private _heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private readonly _executor: StepExecutor;
  private readonly _retryManager: RetryManager;

  constructor(
    private readonly _config: WorkerConfig,
    private readonly _prisma: PrismaClient,
    private readonly _queueManager: QueueManager,
    _redis: Redis,
  ) {
    super();
    this._executor = new StepExecutor();
    this._retryManager = new RetryManager();
    registerDefaultHandlers(this._executor);
    this._setupSignalHandlers();
  }

  private _setupSignalHandlers(): void {
    // Graceful shutdown on SIGTERM
    process.on('SIGTERM', async () => {
      console.log('[Worker] SIGTERM received — graceful shutdown');
      await this.stop();
      process.exit(0);
    });

    process.on('SIGINT', async () => {
      console.log('[Worker] SIGINT received — graceful shutdown');
      await this.stop();
      process.exit(0);
    });

    // SIGKILL (kill -9) cannot be caught — this is the bug:
    // If the process is killed with SIGKILL, the worker status is never
    // updated in the database. TTL-based cleanup runs every 30 minutes
    // (WORKER_STALE_TTL_MS = 1800000), so the worker appears active for too long.
  }

  async start(): Promise<void> {
    if (this._running) return;

    // Register in database
    await this._prisma.worker.upsert({
      where: { id: this._config.workerId },
      update: {
        status: 'ACTIVE',
        lastHeartbeatAt: new Date(),
        hostname: this._config.hostname,
      },
      create: {
        id: this._config.workerId,
        name: this._config.workerName,
        hostname: this._config.hostname,
        status: 'ACTIVE',
        lastHeartbeatAt: new Date(),
        capabilities: {
          stepTypes: this._executor.getRegisteredTypes(),
          maxConcurrency: this._config.concurrency,
        },
        organizationId: this._config.organizationId,
      },
    });

    this._running = true;

    // Start heartbeat
    this._heartbeatTimer = setInterval(async () => {
      await this._heartbeat();
    }, this._config.heartbeatIntervalMs);

    // Start polling
    this._poll().catch(err => {
      console.error('[Worker] Poll loop error:', err);
    });

    console.log(`[Worker] Started: ${this._config.workerName} (concurrency: ${this._config.concurrency})`);
    this.emit('started', { workerId: this._config.workerId });
  }

  async stop(): Promise<void> {
    this._running = false;

    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }

    // Wait for active jobs to complete (with timeout)
    const timeout = Date.now() + 30000;
    while (this._activeJobs > 0 && Date.now() < timeout) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    // Deregister
    await this._prisma.worker.update({
      where: { id: this._config.workerId },
      data: { status: 'OFFLINE' },
    }).catch((err: unknown) => {
      console.error('[Worker] Failed to deregister worker:', err);
    });

    this.emit('stopped', { workerId: this._config.workerId });
  }

  private async _heartbeat(): Promise<void> {
    try {
      await this._prisma.worker.update({
        where: { id: this._config.workerId },
        data: { lastHeartbeatAt: new Date(), status: 'ACTIVE' },
      });
    } catch (err) {
      console.error('[Worker] Heartbeat failed:', err);
    }
  }

  private async _poll(): Promise<void> {
    while (this._running) {
      if (this._activeJobs >= this._config.concurrency) {
        await new Promise(resolve => setTimeout(resolve, 100));
        continue;
      }

      try {
        const item = await this._queueManager.dequeue(
          Math.floor(this._config.queuePollTimeoutMs / 1000),
        );

        if (!item) continue;

        this._activeJobs++;
        this._processItem(item).finally(() => {
          this._activeJobs--;
        });
      } catch (err) {
        if (this._running) {
          console.error('[Worker] Poll error:', err);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    }
  }

  private async _processItem(item: QueueItem): Promise<void> {
    this.emit('job:started', { itemId: item.id, runId: item.runId });

    try {
      await this._prisma.workflowRun.update({
        where: { id: item.runId },
        data: { status: 'RUNNING', startedAt: new Date() },
      });

      // Fetch workflow definition and execute steps
      const run = await this._prisma.workflowRun.findUnique({
        where: { id: item.runId },
        include: { workflow: true },
      });

      if (!run) {
        await this._queueManager.acknowledge(item.id);
        return;
      }

      const definition = run.workflow.definition as any;
      const steps = definition.steps ?? [];

      for (const step of steps) {
        await this._executor.execute(step, {
          stepRunId: `sr_${item.runId}_${step.id}`,
          runId: item.runId,
          workflowId: run.workflowId,
          workerId: this._config.workerId,
          input: item.data.payload as any,
        });
      }

      await this._prisma.workflowRun.update({
        where: { id: item.runId },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });

      await this._queueManager.acknowledge(item.id);
      this.emit('job:completed', { itemId: item.id, runId: item.runId });
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      await this._prisma.workflowRun.update({
        where: { id: item.runId },
        data: { status: 'FAILED', failedAt: new Date() },
      }).catch(() => undefined);

      await this._queueManager.nack(item);
      this.emit('job:failed', { itemId: item.id, runId: item.runId, error });
    }
  }

  get activeJobs(): number {
    return this._activeJobs;
  }

  isRunning(): boolean {
    return this._running;
  }
}
