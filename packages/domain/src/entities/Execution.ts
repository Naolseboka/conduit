import { ExecutionStatus, ExecutionStatusValue } from '../value-objects/ExecutionStatus';

export type TriggerType = 'schedule' | 'api' | 'webhook' | 'manual';

export interface ExecutionProps {
  id: string;
  workflowId: string;
  versionId: string;
  status: ExecutionStatusValue;
  triggeredBy: TriggerType;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  startedAt?: Date;
  completedAt?: Date;
  durationMs?: number;
  retryCount: number;
  parentExecutionId?: string;
  organizationId: string;
  createdAt: Date;
}

export class Execution {
  readonly id: string;
  readonly workflowId: string;
  readonly versionId: string;
  private _status: ExecutionStatus;
  readonly triggeredBy: TriggerType;
  readonly input: Record<string, unknown>;
  private _output: Record<string, unknown> | undefined;
  private _startedAt: Date | undefined;
  private _completedAt: Date | undefined;
  private _durationMs: number | undefined;
  private _retryCount: number;
  readonly parentExecutionId: string | undefined;
  readonly organizationId: string;
  readonly createdAt: Date;

  constructor(props: ExecutionProps) {
    this.id = props.id;
    this.workflowId = props.workflowId;
    this.versionId = props.versionId;
    this._status = ExecutionStatus.of(props.status);
    this.triggeredBy = props.triggeredBy;
    this.input = props.input;
    this._output = props.output;
    this._startedAt = props.startedAt;
    this._completedAt = props.completedAt;
    this._durationMs = props.durationMs;
    this._retryCount = props.retryCount;
    this.parentExecutionId = props.parentExecutionId;
    this.organizationId = props.organizationId;
    this.createdAt = props.createdAt;
  }

  get status(): ExecutionStatus { return this._status; }
  get output(): Record<string, unknown> | undefined { return this._output; }
  get startedAt(): Date | undefined { return this._startedAt; }
  get completedAt(): Date | undefined { return this._completedAt; }
  get durationMs(): number | undefined { return this._durationMs; }
  get retryCount(): number { return this._retryCount; }

  start(): void {
    this._status = this._status.transitionTo('running');
    this._startedAt = new Date();
  }

  complete(output: Record<string, unknown>): void {
    this._status = this._status.transitionTo('completed');
    this._output = output;
    this._completedAt = new Date();
    if (this._startedAt) {
      this._durationMs = this._completedAt.getTime() - this._startedAt.getTime();
    }
  }

  fail(error?: string): void {
    this._status = this._status.transitionTo('failed');
    this._completedAt = new Date();
    if (this._startedAt) {
      this._durationMs = this._completedAt.getTime() - this._startedAt.getTime();
    }
    if (error) {
      this._output = { error };
    }
  }

  cancel(): void {
    this._status = this._status.transitionTo('cancelled');
    this._completedAt = new Date();
  }

  incrementRetryCount(): void {
    this._retryCount += 1;
  }

  isComplete(): boolean {
    return this._status.isTerminal();
  }

  toJSON(): ExecutionProps {
    return {
      id: this.id,
      workflowId: this.workflowId,
      versionId: this.versionId,
      status: this._status.getValue(),
      triggeredBy: this.triggeredBy,
      input: this.input,
      output: this._output,
      startedAt: this._startedAt,
      completedAt: this._completedAt,
      durationMs: this._durationMs,
      retryCount: this._retryCount,
      parentExecutionId: this.parentExecutionId,
      organizationId: this.organizationId,
      createdAt: this.createdAt,
    };
  }
}
