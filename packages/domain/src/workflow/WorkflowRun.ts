import { Entity } from '../common/Entity.js';
import { RunStatus, TriggerType, Priority } from '../common/types.js';
import { workflowStateMachine } from './WorkflowStateMachine.js';

export interface WorkflowRunProps {
  id: string;
  workflowId: string;
  status: RunStatus;
  startedAt: Date | null;
  completedAt: Date | null;
  failedAt: Date | null;
  triggeredBy: TriggerType;
  retryCount: number;
  parentRunId: string | null;
  organizationId: string;
  input: Record<string, unknown>;
  priority: Priority;
  createdAt: Date;
  updatedAt: Date;
}

export class WorkflowRun extends Entity<WorkflowRunProps> {
  get workflowId(): string {
    return this._props.workflowId;
  }

  get status(): RunStatus {
    return this._props.status;
  }

  get startedAt(): Date | null {
    return this._props.startedAt;
  }

  get completedAt(): Date | null {
    return this._props.completedAt;
  }

  get failedAt(): Date | null {
    return this._props.failedAt;
  }

  get triggeredBy(): TriggerType {
    return this._props.triggeredBy;
  }

  get retryCount(): number {
    return this._props.retryCount;
  }

  get organizationId(): string {
    return this._props.organizationId;
  }

  get priority(): Priority {
    return this._props.priority;
  }

  get createdAt(): Date {
    return this._props.createdAt;
  }

  start(): WorkflowRun {
    const newStatus = workflowStateMachine.transitionRun(this._props.status, 'RUNNING');
    return new WorkflowRun({
      ...this._props,
      status: newStatus,
      startedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  complete(): WorkflowRun {
    const newStatus = workflowStateMachine.transitionRun(this._props.status, 'COMPLETED');
    return new WorkflowRun({
      ...this._props,
      status: newStatus,
      completedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  fail(error?: string): WorkflowRun {
    const newStatus = workflowStateMachine.transitionRun(this._props.status, 'FAILED');
    return new WorkflowRun({
      ...this._props,
      status: newStatus,
      failedAt: new Date(),
      updatedAt: new Date(),
    });
  }

  cancel(): WorkflowRun {
    const newStatus = workflowStateMachine.transitionRun(this._props.status, 'CANCELLED');
    return new WorkflowRun({
      ...this._props,
      status: newStatus,
      updatedAt: new Date(),
    });
  }

  getDurationMs(): number | null {
    if (!this._props.startedAt || !this._props.completedAt) return null;
    return this._props.completedAt.getTime() - this._props.startedAt.getTime();
  }

  isTerminal(): boolean {
    return workflowStateMachine.isTerminalRunStatus(this._props.status);
  }

  isActive(): boolean {
    return workflowStateMachine.isActiveRunStatus(this._props.status);
  }

  static create(
    props: Omit<WorkflowRunProps, 'id' | 'createdAt' | 'updatedAt' | 'startedAt' | 'completedAt' | 'failedAt'>,
  ): WorkflowRun {
    return new WorkflowRun({
      ...props,
      id: Entity.generateId('run'),
      startedAt: null,
      completedAt: null,
      failedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  toJSON(): WorkflowRunProps {
    return { ...this._props };
  }
}
