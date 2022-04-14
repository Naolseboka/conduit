import { RetryPolicy } from '../value-objects/RetryPolicy';

describe('RetryPolicy', () => {
  describe('computeDelayMs', () => {
    it('returns initialDelayMs for attempt 0', () => {
      const policy = RetryPolicy.create({
        maxAttempts: 5,
        initialDelayMs: 1000,
        maxDelayMs: 60000,
        backoffMultiplier: 2,
      });
      expect(policy.computeDelayMs(0)).toBe(1000);
    });

    it('doubles delay on each attempt', () => {
      const policy = RetryPolicy.create({
        maxAttempts: 5,
        initialDelayMs: 1000,
        maxDelayMs: 60000,
        backoffMultiplier: 2,
      });
      expect(policy.computeDelayMs(1)).toBe(1000);
      expect(policy.computeDelayMs(2)).toBe(2000);
      expect(policy.computeDelayMs(3)).toBe(4000);
    });

    it('caps delay at maxDelayMs', () => {
      const policy = RetryPolicy.create({
        maxAttempts: 10,
        initialDelayMs: 1000,
        maxDelayMs: 5000,
        backoffMultiplier: 2,
      });
      expect(policy.computeDelayMs(5)).toBe(5000);
      expect(policy.computeDelayMs(10)).toBe(5000);
    });
  });

  describe('shouldRetry', () => {
    it('returns false when attempts exhausted', () => {
      const policy = RetryPolicy.create({
        maxAttempts: 3,
        initialDelayMs: 1000,
        maxDelayMs: 5000,
        backoffMultiplier: 2,
      });
      expect(policy.shouldRetry(3)).toBe(false);
      expect(policy.shouldRetry(4)).toBe(false);
    });

    it('returns true when attempts remaining', () => {
      const policy = RetryPolicy.create({
        maxAttempts: 3,
        initialDelayMs: 1000,
        maxDelayMs: 5000,
        backoffMultiplier: 2,
      });
      expect(policy.shouldRetry(1)).toBe(true);
      expect(policy.shouldRetry(2)).toBe(true);
    });

    it('respects retryableErrors list', () => {
      const policy = RetryPolicy.create({
        maxAttempts: 5,
        initialDelayMs: 1000,
        maxDelayMs: 5000,
        backoffMultiplier: 2,
        retryableErrors: ['TIMEOUT', 'NETWORK_ERROR'],
      });
      expect(policy.shouldRetry(1, 'TIMEOUT')).toBe(true);
      expect(policy.shouldRetry(1, 'NOT_FOUND')).toBe(false);
    });
  });

  describe('factory methods', () => {
    it('noRetry allows only 1 attempt', () => {
      const policy = RetryPolicy.noRetry();
      expect(policy.maxAttempts).toBe(1);
      expect(policy.shouldRetry(1)).toBe(false);
    });

    it('defaultPolicy has sensible values', () => {
      const policy = RetryPolicy.defaultPolicy();
      expect(policy.maxAttempts).toBe(3);
      expect(policy.initialDelayMs).toBe(1000);
    });
  });

  describe('validation', () => {
    it('throws if maxAttempts < 1', () => {
      expect(() =>
        RetryPolicy.create({ maxAttempts: 0, initialDelayMs: 1000, maxDelayMs: 5000, backoffMultiplier: 2 })
      ).toThrow();
    });

    it('throws if maxDelayMs < initialDelayMs', () => {
      expect(() =>
        RetryPolicy.create({ maxAttempts: 3, initialDelayMs: 5000, maxDelayMs: 1000, backoffMultiplier: 2 })
      ).toThrow();
    });
  });
});
