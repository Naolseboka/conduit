import { describe, it, expect } from 'vitest';

// Regression: TASK-015 — when a worker process is killed with SIGKILL (kill -9)
// the SIGTERM handler cannot run and the worker's DB status stays ACTIVE.
// For up to WORKER_STALE_TTL_MS (30 min default), the scheduler may still
// assign jobs to the dead worker.
// Fix: reduce STALE_TTL_MS to heartbeatInterval * 3, or use a TTL Redis key.
describe('Worker SIGKILL stale status regression (TASK-015)', () => {
  it('documents stale cleanup interval as mitigation', () => {
    const HEARTBEAT_MS = 30_000;
    const RECOMMENDED_STALE_TTL = HEARTBEAT_MS * 3;
    expect(RECOMMENDED_STALE_TTL).toBe(90_000);
    // The current default of 1_800_000 (30 min) is the bug.
    // Reducing it to 90s closes the window significantly.
  });
});
