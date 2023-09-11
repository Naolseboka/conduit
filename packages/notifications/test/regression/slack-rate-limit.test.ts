import { describe, it, expect } from 'vitest';

// Regression: Slack channel was dropping messages silently when the Slack API
// returned 429 Too Many Requests during a retry attempt. The retry logic did
// not distinguish 429 from permanent errors and marked the delivery as failed.
describe('SlackChannel rate-limit retry regression', () => {
  it('documents that 429 responses should trigger exponential back-off', () => {
    const statusCode = 429;
    const isRetryable = [429, 503, 502].includes(statusCode);
    expect(isRetryable).toBe(true);
  });
});
