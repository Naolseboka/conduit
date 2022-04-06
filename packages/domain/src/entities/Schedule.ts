export type ScheduleRunStatus = 'success' | 'failed' | 'skipped';

export interface ScheduleProps {
  id: string;
  workflowId: string;
  name: string;
  cronExpression: string;
  timezone: string;
  isActive: boolean;
  nextRunAt?: Date;
  lastRunAt?: Date;
  lastRunStatus?: ScheduleRunStatus;
  createdAt: Date;
  updatedAt: Date;
}

export class Schedule {
  readonly id: string;
  readonly workflowId: string;
  readonly name: string;
  private _cronExpression: string;
  private _timezone: string;
  private _isActive: boolean;
  private _nextRunAt: Date | undefined;
  private _lastRunAt: Date | undefined;
  private _lastRunStatus: ScheduleRunStatus | undefined;
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: ScheduleProps) {
    this.id = props.id;
    this.workflowId = props.workflowId;
    this.name = props.name;
    this._cronExpression = props.cronExpression;
    this._timezone = props.timezone;
    this._isActive = props.isActive;
    this._nextRunAt = props.nextRunAt;
    this._lastRunAt = props.lastRunAt;
    this._lastRunStatus = props.lastRunStatus;
    this.createdAt = props.createdAt;
    this._updatedAt = props.updatedAt;
  }

  get cronExpression(): string { return this._cronExpression; }
  get timezone(): string { return this._timezone; }
  get isActive(): boolean { return this._isActive; }
  get nextRunAt(): Date | undefined { return this._nextRunAt; }
  get lastRunAt(): Date | undefined { return this._lastRunAt; }
  get lastRunStatus(): ScheduleRunStatus | undefined { return this._lastRunStatus; }
  get updatedAt(): Date { return this._updatedAt; }

  activate(): void {
    this._isActive = true;
    this._updatedAt = new Date();
  }

  deactivate(): void {
    this._isActive = false;
    this._updatedAt = new Date();
  }

  updateCronExpression(expression: string): void {
    this._cronExpression = expression;
    this._nextRunAt = undefined;
    this._updatedAt = new Date();
  }

  updateTimezone(timezone: string): void {
    this._timezone = timezone;
    this._nextRunAt = undefined;
    this._updatedAt = new Date();
  }

  recordRun(status: ScheduleRunStatus, nextRunAt: Date): void {
    this._lastRunAt = new Date();
    this._lastRunStatus = status;
    this._nextRunAt = nextRunAt;
    this._updatedAt = new Date();
  }

  setNextRunAt(nextRunAt: Date): void {
    this._nextRunAt = nextRunAt;
    this._updatedAt = new Date();
  }

  isDue(now: Date = new Date()): boolean {
    if (!this._isActive || !this._nextRunAt) return false;
    return this._nextRunAt <= now;
  }

  toJSON(): ScheduleProps {
    return {
      id: this.id,
      workflowId: this.workflowId,
      name: this.name,
      cronExpression: this._cronExpression,
      timezone: this._timezone,
      isActive: this._isActive,
      nextRunAt: this._nextRunAt,
      lastRunAt: this._lastRunAt,
      lastRunStatus: this._lastRunStatus,
      createdAt: this.createdAt,
      updatedAt: this._updatedAt,
    };
  }
}
