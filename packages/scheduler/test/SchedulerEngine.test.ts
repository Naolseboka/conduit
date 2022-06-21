import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SchedulerEngine, ScheduleRecord, ScheduleRepository } from '../src/SchedulerEngine.js';
import { ScheduleLock } from '../src/ScheduleLock.js';

function makeMockRepo(schedules: ScheduleRecord[] = []): ScheduleRepository {
  return {
    findDueSchedules: vi.fn().mockResolvedValue(schedules),
    updateNextRun: vi.fn().mockResolvedValue(undefined),
  };
}

function makeMockLock(acquires = true): ScheduleLock {
  return {
    acquire: vi.fn().mockResolvedValue(acquires ? 'lock-token-123' : null),
    release: vi.fn().mockResolvedValue(true),
    renew: vi.fn().mockResolvedValue(true),
    isLocked: vi.fn().mockResolvedValue(false),
    getTtl: vi.fn().mockResolvedValue(60000),
  } as unknown as ScheduleLock;
}

const dueSchedule: ScheduleRecord = {
  id: 'sched_1',
  workflowId: 'wf_data_pipeline',
  cronExpression: '0 * * * *',
  timezone: 'UTC',
  isActive: true,
  nextRunAt: new Date(Date.now() - 60000),
  lastRunAt: null,
  organizationId: 'org_platform',
};

describe('SchedulerEngine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts and stops correctly', () => {
    const engine = new SchedulerEngine(makeMockRepo(), makeMockLock(), { intervalMs: 1000 });
    engine.start();
    expect(engine.isRunning()).toBe(true);
    engine.stop();
    expect(engine.isRunning()).toBe(false);
  });

  it('does not double-start', () => {
    const repo = makeMockRepo();
    const engine = new SchedulerEngine(repo, makeMockLock(), { intervalMs: 30000 });
    engine.start();
    engine.start(); // second call should be a no-op
    expect(engine.isRunning()).toBe(true);
    engine.stop();
  });

  it('fires schedule:fired event for due schedules', async () => {
    const repo = makeMockRepo([dueSchedule]);
    const lock = makeMockLock(true);
    const engine = new SchedulerEngine(repo, lock, { intervalMs: 30000 });

    const firedEvents: unknown[] = [];
    engine.on('schedule:fired', (e) => firedEvents.push(e));

    engine.start();
    await vi.runAllTimersAsync();

    expect(firedEvents.length).toBeGreaterThan(0);
    expect((firedEvents[0] as any).scheduleId).toBe('sched_1');
    engine.stop();
  });

  it('skips schedule when lock is not acquired', async () => {
    const repo = makeMockRepo([dueSchedule]);
    const lock = makeMockLock(false);
    const engine = new SchedulerEngine(repo, lock, { intervalMs: 30000 });

    const firedEvents: unknown[] = [];
    const lockedEvents: unknown[] = [];
    engine.on('schedule:fired', (e) => firedEvents.push(e));
    engine.on('schedule:locked', (e) => lockedEvents.push(e));

    engine.start();
    await vi.runAllTimersAsync();

    expect(firedEvents).toHaveLength(0);
    expect(lockedEvents.length).toBeGreaterThan(0);
    engine.stop();
  });

  it('releases lock after processing', async () => {
    const repo = makeMockRepo([dueSchedule]);
    const lock = makeMockLock(true);
    const engine = new SchedulerEngine(repo, lock, { intervalMs: 30000 });

    engine.start();
    await vi.runAllTimersAsync();
    engine.stop();

    expect(lock.release).toHaveBeenCalledWith('sched_1', 'lock-token-123');
  });

  it('emits tick event', async () => {
    const repo = makeMockRepo([]);
    const engine = new SchedulerEngine(repo, makeMockLock(), { intervalMs: 30000 });

    const ticks: unknown[] = [];
    engine.on('tick', (e) => ticks.push(e));

    engine.start();
    await vi.runAllTimersAsync();
    engine.stop();

    expect(ticks.length).toBeGreaterThan(0);
  });

  // TODO: test timezone handling edge cases (DST transitions)
  // TODO: test lock renewal behavior for long-running workflows (TASK-016)
});
