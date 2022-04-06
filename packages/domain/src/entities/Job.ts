import { JobStatus, JobStatusValue } from '../value-objects/JobStatus';

export interface JobProps {
  id: string;
  executionId: string;
  stepName: string;
  status: JobStatusValue;
  workerPoolId?: string;
  attemptNumber: number;
  maxAttempts: number;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  queuedAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  errorMessage?: string;
  errorStack?: string;
}

export class Job {
  readonly id: string;
  readonly executionId: string;
  readonly stepName: string;
  private _status: JobStatus;
  readonly workerPoolId: string | undefined;
  private _attemptNumber: number;
  readonly maxAttempts: number;
  readonly input: Record<string, unknown>;
  private _output: Record<string, unknown> | undefined;
  private _queuedAt: Date | undefined;
  private _startedAt: Date | undefined;
  private _completedAt: Date | undefined;
  private _errorMessage: string | undefined;
  private _errorStack: string | undefined;

  constructor(props: JobProps) {
    this.id = props.id;
    this.executionId = props.executionId;
    this.stepName = props.stepName;
    this._status = JobStatus.of(props.status);
    this.workerPoolId = props.workerPoolId;
    this._attemptNumber = props.attemptNumber;
    this.maxAttempts = props.maxAttempts;
    this.input = props.input;
    this._output = props.output;
    this._queuedAt = props.queuedAt;
    this._startedAt = props.startedAt;
    this._completedAt = props.completedAt;
    this._errorMessage = props.errorMessage;
    this._errorStack = props.errorStack;
  }

  get status(): JobStatus { return this._status; }
  get attemptNumber(): number { return this._attemptNumber; }
  get output(): Record<string, unknown> | undefined { return this._output; }
  get queuedAt(): Date | undefined { return this._queuedAt; }
  get startedAt(): Date | undefined { return this._startedAt; }
  get completedAt(): Date | undefined { return this._completedAt; }
  get errorMessage(): string | undefined { return this._errorMessage; }
  get errorStack(): string | undefined { return this._errorStack; }

  enqueue(): void {
    this._status = this._status.transitionTo('queued');
    this._queuedAt = new Date();
  }

  start(): void {
    this._status = this._status.transitionTo('running');
    this._startedAt = new Date();
  }

  complete(output: Record<string, unknown>): void {
    this._status = this._status.transitionTo('completed');
    this._output = output;
    this._completedAt = new Date();
  }

  fail(errorMessage: string, errorStack?: string): void {
    this._status = this._status.transitionTo('failed');
    this._errorMessage = errorMessage;
    this._errorStack = errorStack;
    this._completedAt = new Date();
  }

  skip(): void {
    this._status = this._status.transitionTo('skipped');
    this._completedAt = new Date();
  }

  retry(): void {
    this._status = this._status.transitionTo('queued');
    this._attemptNumber += 1;
    this._queuedAt = new Date();
    this._startedAt = undefined;
    this._errorMessage = undefined;
    this._errorStack = undefined;
  }

  canRetry(): boolean {
    return this._attemptNumber < this.maxAttempts;
  }

  queueWaitMs(): number | undefined {
    if (!this._queuedAt || !this._startedAt) return undefined;
    return this._startedAt.getTime() - this._queuedAt.getTime();
  }

  toJSON(): JobProps {
    return {
      id: this.id,
      executionId: this.executionId,
      stepName: this.stepName,
      status: this._status.getValue(),
      workerPoolId: this.workerPoolId,
      attemptNumber: this._attemptNumber,
      maxAttempts: this.maxAttempts,
      input: this.input,
      output: this._output,
      queuedAt: this._queuedAt,
      startedAt: this._startedAt,
      completedAt: this._completedAt,
      errorMessage: this._errorMessage,
      errorStack: this._errorStack,
    };
  }
}
