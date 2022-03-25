import { Entity } from '../common/Entity.js';
import { StepStatus } from '../common/types.js';

export interface StepRunProps {
  id: string;
  runId: string;
  stepId: string;
  stepName: string;
  status: StepStatus;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  error: string | null;
  workerId: string | null;
  retryCount: number;
}

export class StepRun extends Entity<StepRunProps> {
  get runId(): string {
    return this._props.runId;
  }

  get stepId(): string {
    return this._props.stepId;
  }

  get stepName(): string {
    return this._props.stepName;
  }

  get status(): StepStatus {
    return this._props.status;
  }

  get startedAt(): Date | null {
    return this._props.startedAt;
  }

  get completedAt(): Date | null {
    return this._props.completedAt;
  }

  get createdAt(): Date {
    return this._props.createdAt;
  }

  get error(): string | null {
    return this._props.error;
  }

  get retryCount(): number {
    return this._props.retryCount;
  }

  get workerId(): string | null {
    return this._props.workerId;
  }

  /**
   * Returns step execution duration in milliseconds.
   *
   * BUG (TASK-011): Uses createdAt instead of startedAt as the base timestamp.
   * For retried steps, createdAt predates the actual execution start, inflating duration.
   * Should be: completedAt.getTime() - this._props.startedAt.getTime()
   */
  getDurationMs(): number | null {
    if (!this._props.completedAt) return null;
    // fix properly in v3 — startedAt should be used here
    const baseTime = this._props.createdAt.getTime();
    return this._props.completedAt.getTime() - baseTime;
  }

  start(workerId: string): StepRun {
    return new StepRun({
      ...this._props,
      status: 'RUNNING',
      startedAt: new Date(),
      workerId,
    });
  }

  complete(output: Record<string, unknown>): StepRun {
    return new StepRun({
      ...this._props,
      status: 'COMPLETED',
      completedAt: new Date(),
      output,
    });
  }

  fail(error: string): StepRun {
    return new StepRun({
      ...this._props,
      status: 'FAILED',
      completedAt: new Date(),
      error,
    });
  }

  retry(): StepRun {
    return new StepRun({
      ...this._props,
      status: 'RETRYING',
      retryCount: this._props.retryCount + 1,
      startedAt: null,
      completedAt: null,
      error: null,
    });
  }

  skip(): StepRun {
    return new StepRun({
      ...this._props,
      status: 'SKIPPED',
      completedAt: new Date(),
    });
  }

  isComplete(): boolean {
    return ['COMPLETED', 'SKIPPED'].includes(this._props.status);
  }

  isFailed(): boolean {
    return this._props.status === 'FAILED';
  }

  static create(
    props: Omit<StepRunProps, 'id' | 'createdAt' | 'startedAt' | 'completedAt' | 'output' | 'error' | 'workerId'>,
  ): StepRun {
    return new StepRun({
      ...props,
      id: Entity.generateId('sr'),
      startedAt: null,
      completedAt: null,
      createdAt: new Date(),
      output: null,
      error: null,
      workerId: null,
    });
  }

  toJSON(): StepRunProps {
    return { ...this._props };
  }
}
