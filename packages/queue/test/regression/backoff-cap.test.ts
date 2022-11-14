import { describe, it, expect } from 'vitest';
import { RetryPolicy } from '@conduit/domain';

// Regression: BUG-2 — exponential backoff delay was not capped at maxDelayMs.
// On attempt 10+, delay grew to thousands of seconds (unbounded).
describe('RetryPolicy backoff cap regression (BUG-2)', () => {
  it('caps delay at maxDelayMs regardless of attempt number', () => {
    const policy = RetryPolicy.create({
      maxAttempts: 20,
      initialDelayMs: 1000,
      maxDelayMs: 30000,
      backoffMultiplier: 2,
    });
    const delay = policy.computeDelayMs(15);
    expect(delay).toBeLessThanOrEqual(30000);
  });
});
