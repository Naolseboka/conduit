import { StepDefinition, StepRetryPolicyConfig } from '../common/types.js';

export class Step {
  constructor(private readonly _def: StepDefinition) {}

  get id(): string {
    return this._def.id;
  }

  get name(): string {
    return this._def.name;
  }

  get type(): string {
    return this._def.type;
  }

  get config(): Record<string, unknown> {
    return { ...this._def.config };
  }

  get retryPolicy(): StepRetryPolicyConfig | undefined {
    return this._def.retryPolicy;
  }

  get timeout(): number | undefined {
    return this._def.timeout;
  }

  get dependsOn(): string[] {
    return this._def.dependsOn ?? [];
  }

  hasDependencies(): boolean {
    return (this._def.dependsOn?.length ?? 0) > 0;
  }

  computeBackoffDelay(attempt: number): number {
    const policy = this._def.retryPolicy;
    if (!policy) return 0;

    switch (policy.backoffType) {
      case 'fixed':
        return policy.initialDelayMs;
      case 'linear':
        return policy.initialDelayMs * attempt;
      case 'exponential':
        return Math.min(
          policy.initialDelayMs * Math.pow(2, attempt - 1),
          policy.maxDelayMs ?? Infinity,
        );
    }
  }

  toDefinition(): StepDefinition {
    return { ...this._def };
  }
}
