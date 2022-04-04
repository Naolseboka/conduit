import { InvalidStatusTransitionError } from '../errors/DomainError';

export type JobStatusValue = 'pending' | 'queued' | 'running' | 'completed' | 'failed' | 'skipped';

const VALID_TRANSITIONS: Record<JobStatusValue, JobStatusValue[]> = {
  pending: ['queued', 'skipped'],
  queued: ['running', 'failed'],
  running: ['completed', 'failed'],
  completed: [],
  failed: ['queued'],
  skipped: [],
};

export class JobStatus {
  private constructor(private readonly value: JobStatusValue) {}

  static of(value: string): JobStatus {
    const validValues: JobStatusValue[] = ['pending', 'queued', 'running', 'completed', 'failed', 'skipped'];
    if (!validValues.includes(value as JobStatusValue)) {
      throw new Error(`Invalid job status: ${value}`);
    }
    return new JobStatus(value as JobStatusValue);
  }

  static pending(): JobStatus { return new JobStatus('pending'); }
  static queued(): JobStatus { return new JobStatus('queued'); }
  static running(): JobStatus { return new JobStatus('running'); }
  static completed(): JobStatus { return new JobStatus('completed'); }
  static failed(): JobStatus { return new JobStatus('failed'); }
  static skipped(): JobStatus { return new JobStatus('skipped'); }

  canTransitionTo(next: JobStatusValue): boolean {
    return VALID_TRANSITIONS[this.value].includes(next);
  }

  transitionTo(next: JobStatusValue): JobStatus {
    if (!this.canTransitionTo(next)) {
      throw new InvalidStatusTransitionError(this.value, next, 'Job');
    }
    return new JobStatus(next);
  }

  isTerminal(): boolean {
    return ['completed', 'failed', 'skipped'].includes(this.value);
  }

  isActive(): boolean {
    return this.value === 'queued' || this.value === 'running';
  }

  toString(): string { return this.value; }
  equals(other: JobStatus): boolean { return this.value === other.value; }
  getValue(): JobStatusValue { return this.value; }
}
