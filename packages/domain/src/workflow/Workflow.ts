import { ValidationError } from '@conduit/shared';
import { Entity } from '../common/Entity.js';
import { WorkflowStatus, WorkflowDefinition } from '../common/types.js';
import { workflowStateMachine } from './WorkflowStateMachine.js';

export interface WorkflowProps {
  id: string;
  name: string;
  slug: string;
  version: number;
  definition: WorkflowDefinition;
  status: WorkflowStatus;
  organizationId: string;
  createdById: string;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

export class Workflow extends Entity<WorkflowProps> {
  get name(): string {
    return this._props.name;
  }

  get slug(): string {
    return this._props.slug;
  }

  get version(): number {
    return this._props.version;
  }

  get definition(): WorkflowDefinition {
    return this._props.definition;
  }

  get status(): WorkflowStatus {
    return this._props.status;
  }

  get organizationId(): string {
    return this._props.organizationId;
  }

  get createdById(): string {
    return this._props.createdById;
  }

  get tags(): string[] {
    return [...this._props.tags];
  }

  get createdAt(): Date {
    return this._props.createdAt;
  }

  get updatedAt(): Date {
    return this._props.updatedAt;
  }

  activate(): Workflow {
    const newStatus = workflowStateMachine.transitionWorkflow(this._props.status, 'ACTIVE');
    return new Workflow({ ...this._props, status: newStatus, updatedAt: new Date() });
  }

  pause(): Workflow {
    const newStatus = workflowStateMachine.transitionWorkflow(this._props.status, 'PAUSED');
    return new Workflow({ ...this._props, status: newStatus, updatedAt: new Date() });
  }

  deprecate(): Workflow {
    const newStatus = workflowStateMachine.transitionWorkflow(this._props.status, 'DEPRECATED');
    return new Workflow({ ...this._props, status: newStatus, updatedAt: new Date() });
  }

  incrementVersion(): Workflow {
    return new Workflow({
      ...this._props,
      version: this._props.version + 1,
      updatedAt: new Date(),
    });
  }

  updateDefinition(definition: WorkflowDefinition): Workflow {
    if (this._props.status === 'DEPRECATED') {
      throw new ValidationError('Cannot update a deprecated workflow');
    }
    return new Workflow({
      ...this._props,
      definition,
      version: this._props.version + 1,
      updatedAt: new Date(),
    });
  }

  isRunnable(): boolean {
    return this._props.status === 'ACTIVE';
  }

  static create(props: Omit<WorkflowProps, 'id' | 'createdAt' | 'updatedAt' | 'version'>): Workflow {
    return new Workflow({
      ...props,
      id: Entity.generateId('wf'),
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  toJSON(): WorkflowProps {
    return { ...this._props };
  }
}
