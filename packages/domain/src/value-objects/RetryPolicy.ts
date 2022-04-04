export interface RetryPolicyConfig {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
  retryableErrors?: string[];
}

export class RetryPolicy {
  readonly maxAttempts: number;
  readonly initialDelayMs: number;
  readonly maxDelayMs: number;
  readonly backoffMultiplier: number;
  readonly retryableErrors: string[];

  private constructor(config: RetryPolicyConfig) {
    if (config.maxAttempts < 1) {
      throw new Error('maxAttempts must be at least 1');
    }
    if (config.initialDelayMs < 0) {
      throw new Error('initialDelayMs must be non-negative');
    }
    if (config.maxDelayMs < config.initialDelayMs) {
      throw new Error('maxDelayMs must be >= initialDelayMs');
    }
    if (config.backoffMultiplier < 1) {
      throw new Error('backoffMultiplier must be >= 1');
    }
    this.maxAttempts = config.maxAttempts;
    this.initialDelayMs = config.initialDelayMs;
    this.maxDelayMs = config.maxDelayMs;
    this.backoffMultiplier = config.backoffMultiplier;
    this.retryableErrors = config.retryableErrors ?? [];
  }

  static create(config: RetryPolicyConfig): RetryPolicy {
    return new RetryPolicy(config);
  }

  static noRetry(): RetryPolicy {
    return new RetryPolicy({
      maxAttempts: 1,
      initialDelayMs: 0,
      maxDelayMs: 0,
      backoffMultiplier: 1,
    });
  }

  static defaultPolicy(): RetryPolicy {
    return new RetryPolicy({
      maxAttempts: 3,
      initialDelayMs: 1000,
      maxDelayMs: 30000,
      backoffMultiplier: 2,
    });
  }

  computeDelayMs(attemptNumber: number): number {
    if (attemptNumber <= 0) return this.initialDelayMs;
    const delay = this.initialDelayMs * Math.pow(this.backoffMultiplier, attemptNumber - 1);
    return Math.min(delay, this.maxDelayMs);
  }

  shouldRetry(attemptNumber: number, errorCode?: string): boolean {
    if (attemptNumber >= this.maxAttempts) return false;
    if (this.retryableErrors.length > 0 && errorCode) {
      return this.retryableErrors.includes(errorCode);
    }
    return true;
  }

  toJSON(): RetryPolicyConfig {
    return {
      maxAttempts: this.maxAttempts,
      initialDelayMs: this.initialDelayMs,
      maxDelayMs: this.maxDelayMs,
      backoffMultiplier: this.backoffMultiplier,
      retryableErrors: this.retryableErrors,
    };
  }
}
