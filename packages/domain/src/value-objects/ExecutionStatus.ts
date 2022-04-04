import { InvalidStatusTransitionError } from '../errors/DomainError';

export type ExecutionStatusValue = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

const VALID_TRANSITIONS: Record<ExecutionStatusValue, ExecutionStatusValue[]> = {
  pending: ['running', 'cancelled'],
  running: ['completed', 'failed', 'cancelled'],
  completed: [],
  failed: ['pending'],
  cancelled: [],
};

export class ExecutionStatus {
  private constructor(private readonly value: ExecutionStatusValue) {}

  static of(value: string): ExecutionStatus {
    const validValues: ExecutionStatusValue[] = ['pending', 'running', 'completed', 'failed', 'cancelled'];
    if (!validValues.includes(value as ExecutionStatusValue)) {
      throw new Error(`Invalid execution status: ${value}`);
    }
    return new ExecutionStatus(value as ExecutionStatusValue);
  }

  static pending(): ExecutionStatus { return new ExecutionStatus('pending'); }
  static running(): ExecutionStatus { return new ExecutionStatus('running'); }
  static completed(): ExecutionStatus { return new ExecutionStatus('completed'); }
  static failed(): ExecutionStatus { return new ExecutionStatus('failed'); }
  static cancelled(): ExecutionStatus { return new ExecutionStatus('cancelled'); }

  canTransitionTo(next: ExecutionStatusValue): boolean {
    return VALID_TRANSITIONS[this.value].includes(next);
  }

  transitionTo(next: ExecutionStatusValue): ExecutionStatus {
    if (!this.canTransitionTo(next)) {
      throw new InvalidStatusTransitionError(this.value, next, 'Execution');
    }
    return new ExecutionStatus(next);
  }

  isTerminal(): boolean {
    return this.value === 'completed' || this.value === 'failed' || this.value === 'cancelled';
  }

  isActive(): boolean {
    return this.value === 'pending' || this.value === 'running';
  }

  toString(): string { return this.value; }
  equals(other: ExecutionStatus): boolean { return this.value === other.value; }
  getValue(): ExecutionStatusValue { return this.value; }
}
