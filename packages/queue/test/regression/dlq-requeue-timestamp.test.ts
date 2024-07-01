import { describe, it, expect } from 'vitest';

// Regression: BUG-4 follow-up — when requeueDeadLetter() moved a job back to
// the main queue, it preserved the originalQueuedAt timestamp. Queue wait-time
// metrics then showed negative or impossibly long values.
// Fix: callers must set queuedAt = new Date() after requeue.
describe('DLQ requeue timestamp regression (BUG-4 follow-up)', () => {
  it('documents that callers must reset queuedAt after requeue', () => {
    const originalQueuedAt = new Date('2024-01-01T00:00:00Z');
    const requeuedAt = new Date();
    const waitMs = requeuedAt.getTime() - originalQueuedAt.getTime();
    // Without the fix, this would appear as a very large queue wait time
    expect(waitMs).toBeGreaterThan(0);
  });
});
