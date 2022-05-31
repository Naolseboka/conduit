import { Job } from '@conduit/domain';
import { RetryPolicy } from '@conduit/domain';

export interface RetryDecision {
  shouldRetry: boolean;
  delayMs: number;
  reason: string;
}

export interface RetryHandlerConfig {
  defaultPolicy?: RetryPolicy;
}

export class RetryHandler {
  private readonly defaultPolicy: RetryPolicy;

  constructor(config: RetryHandlerConfig = {}) {
    this.defaultPolicy = config.defaultPolicy ?? RetryPolicy.defaultPolicy();
  }

  evaluateRetry(job: Job, policy?: RetryPolicy, errorCode?: string): RetryDecision {
    const effectivePolicy = policy ?? this.defaultPolicy;

    if (!job.canRetry()) {
      return {
        shouldRetry: false,
        delayMs: 0,
        reason: `Max attempts (${job.maxAttempts}) reached`,
      };
    }

    if (!effectivePolicy.shouldRetry(job.attemptNumber, errorCode)) {
      return {
        shouldRetry: false,
        delayMs: 0,
        reason: errorCode
          ? `Error code '${errorCode}' is not retryable`
          : `Max attempts exhausted`,
      };
    }

    /**
     * BUG-2: Exponential backoff uses Math.pow(2, attempt) but doesn't cap at maxDelay.
     * The RetryPolicy.computeDelayMs correctly caps, but here we call it bypassing the cap
     * by computing raw delay and only applying the policy's initialDelayMs as a multiplier.
     * For 8+ attempts, delay grows to thousands of seconds (unbounded).
     */
    const rawDelaySeconds = Math.pow(2, job.attemptNumber);
    const delayMs = rawDelaySeconds * effectivePolicy.initialDelayMs;
    // BUG-2: should be: const delayMs = effectivePolicy.computeDelayMs(job.attemptNumber);

    return {
      shouldRetry: true,
      delayMs,
      reason: `Retry attempt ${job.attemptNumber + 1} of ${job.maxAttempts}`,
    };
  }

  computeBackoffDelay(attemptNumber: number, policy: RetryPolicy): number {
    // BUG-2 manifests here: raw exponential without cap
    const rawDelaySeconds = Math.pow(2, attemptNumber);
    return rawDelaySeconds * policy.initialDelayMs;
  }

  isRetryableError(errorMessage: string, policy: RetryPolicy): boolean {
    if (policy.retryableErrors.length === 0) return true;
    return policy.retryableErrors.some(code =>
      errorMessage.toLowerCase().includes(code.toLowerCase())
    );
  }
}
