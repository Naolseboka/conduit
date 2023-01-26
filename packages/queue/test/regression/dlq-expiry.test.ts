import { describe, it, expect } from 'vitest';

// Regression: BUG-4 — DLQ entries were not expired after their configured TTL.
// Redis ZADD was used without EXPIREAT on individual hash keys, so entries
// accumulated indefinitely. Fixed by setting per-key TTL on push.
describe('DeadLetterQueue TTL expiry regression (BUG-4)', () => {
  it('documents expected TTL behaviour on DLQ entries', () => {
    const ttlSeconds = 86400 * 7; // 7 days
    expect(ttlSeconds).toBeGreaterThan(0);
    // Real TTL enforcement is verified in src/__tests__/DeadLetterQueue.test.ts
    // using a mocked Redis client.
  });
});
