import { Entity } from '../common/Entity.js';
import { CronExpression } from './CronExpression.js';

export interface ScheduleProps {
  id: string;
  workflowId: string;
  cronExpression: string;
  timezone: string;
  isActive: boolean;
  nextRunAt: Date | null;
  lastRunAt: Date | null;
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
}

export class Schedule extends Entity<ScheduleProps> {
  private _cron: CronExpression;

  constructor(props: ScheduleProps) {
    super(props);
    this._cron = new CronExpression(props.cronExpression);
  }

  get workflowId(): string {
    return this._props.workflowId;
  }

  get cronExpression(): string {
    return this._props.cronExpression;
  }

  get timezone(): string {
    return this._props.timezone;
  }

  get isActive(): boolean {
    return this._props.isActive;
  }

  get nextRunAt(): Date | null {
    return this._props.nextRunAt;
  }

  get lastRunAt(): Date | null {
    return this._props.lastRunAt;
  }

  get organizationId(): string {
    return this._props.organizationId;
  }

  isDue(now: Date): boolean {
    if (!this._props.isActive || !this._props.nextRunAt) return false;
    return now >= this._props.nextRunAt;
  }

  computeNextRun(after: Date): Date {
    return this._cron.getNextDate(after);
  }

  markFired(firedAt: Date, next: Date): Schedule {
    return new Schedule({
      ...this._props,
      lastRunAt: firedAt,
      nextRunAt: next,
      updatedAt: new Date(),
    });
  }

  activate(): Schedule {
    const nextRunAt = this._cron.getNextDate(new Date());
    return new Schedule({ ...this._props, isActive: true, nextRunAt, updatedAt: new Date() });
  }

  deactivate(): Schedule {
    return new Schedule({ ...this._props, isActive: false, updatedAt: new Date() });
  }

  isValid(): boolean {
    return this._cron.isValid();
  }

  static create(
    props: Omit<ScheduleProps, 'id' | 'createdAt' | 'updatedAt' | 'nextRunAt' | 'lastRunAt'>,
  ): Schedule {
    const cron = new CronExpression(props.cronExpression);
    return new Schedule({
      ...props,
      id: Entity.generateId('sched'),
      nextRunAt: props.isActive ? cron.getNextDate(new Date()) : null,
      lastRunAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  toJSON(): ScheduleProps {
    return { ...this._props };
  }
}
