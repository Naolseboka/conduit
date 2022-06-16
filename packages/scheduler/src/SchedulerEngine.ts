import { Schedule } from '@conduit/domain';
import { CronParser } from './CronParser';
import { ScheduleLock } from './ScheduleLock';
import { TriggerEvaluator } from './TriggerEvaluator';
import { generateToken } from '@conduit/shared';

export interface SchedulerEngineConfig {
  tickIntervalMs?: number;
  nodeId?: string;
  maxConcurrentTriggers?: number;
}

export interface ScheduleTriggerCallback {
  (scheduleId: string, workflowId: string, scheduledTime: Date): Promise<void>;
}

export interface ScheduleRepository {
  findActiveDue(now: Date): Promise<Schedule[]>;
  update(schedule: Schedule): Promise<void>;
  findById(id: string): Promise<Schedule | null>;
}

export class SchedulerEngine {
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private readonly tickIntervalMs: number;
  private readonly nodeId: string;
  private readonly triggerEvaluator: TriggerEvaluator;
  private running = false;

  constructor(
    private readonly scheduleRepo: ScheduleRepository,
    private readonly lock: ScheduleLock,
    private readonly onTrigger: ScheduleTriggerCallback,
    config: SchedulerEngineConfig = {}
  ) {
    this.tickIntervalMs = config.tickIntervalMs ?? 60_000;
    this.nodeId = config.nodeId ?? `scheduler-${process.pid}`;
    this.triggerEvaluator = new TriggerEvaluator();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.tickTimer = setInterval(() => this.tick(), this.tickIntervalMs);
    // Run first tick immediately
    void this.tick();
  }

  stop(): void {
    this.running = false;
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  async tick(): Promise<void> {
    const now = new Date();

    let dueSchedules: Schedule[];
    try {
      dueSchedules = await this.scheduleRepo.findActiveDue(now);
    } catch (err) {
      console.error('[SchedulerEngine] Failed to fetch due schedules', err);
      return;
    }

    await Promise.allSettled(
      dueSchedules.map(schedule => this.processSchedule(schedule, now))
    );
  }

  private async processSchedule(schedule: Schedule, now: Date): Promise<void> {
    const evaluation = this.triggerEvaluator.evaluate(schedule, now);
    if (!evaluation.shouldTrigger) return;

    const lockToken = generateToken(16);
    const lock = await this.lock.acquire(schedule.id, lockToken);
    if (!lock) return; // another node is handling this schedule

    try {
      const scheduledTime = schedule.nextRunAt!;

      await this.onTrigger(schedule.id, schedule.workflowId, scheduledTime);

      const nextRun = this.computeNextRun(schedule);
      schedule.recordRun('success', nextRun);
      await this.scheduleRepo.update(schedule);
    } catch (err) {
      console.error(`[SchedulerEngine] Error triggering schedule ${schedule.id}`, err);
      const nextRun = this.computeNextRun(schedule);
      schedule.recordRun('failed', nextRun);
      await this.scheduleRepo.update(schedule);
    } finally {
      await this.lock.release(schedule.id, lockToken);
    }
  }

  /**
   * Computes the next run time after a schedule fires.
   * BUG-1: Uses local system time (new Date()) as the reference for computing nextRunAt
   * instead of anchoring to the schedule's configured timezone. When the server timezone
   * differs from the schedule timezone, mid-hour updates cause progressive drift.
   */
  private computeNextRun(schedule: Schedule): Date {
    const result = CronParser.getNextRunAfter(
      schedule.cronExpression,
      schedule.timezone,
      new Date() // BUG-1: should be schedule.nextRunAt to avoid local-time drift
    );
    return result.nextRunAt;
  }

  isRunning(): boolean {
    return this.running;
  }
}
