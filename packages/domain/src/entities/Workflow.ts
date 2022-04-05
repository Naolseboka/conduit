export type WorkflowStatus = 'draft' | 'active' | 'archived';

export interface WorkflowProps {
  id: string;
  name: string;
  organizationId: string;
  description?: string;
  status: WorkflowStatus;
  currentVersionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export class Workflow {
  readonly id: string;
  readonly name: string;
  readonly organizationId: string;
  readonly description: string | undefined;
  private _status: WorkflowStatus;
  private _currentVersionId: string | undefined;
  readonly createdAt: Date;
  private _updatedAt: Date;

  constructor(props: WorkflowProps) {
    this.id = props.id;
    this.name = props.name;
    this.organizationId = props.organizationId;
    this.description = props.description;
    this._status = props.status;
    this._currentVersionId = props.currentVersionId;
    this.createdAt = props.createdAt;
    this._updatedAt = props.updatedAt;
  }

  get status(): WorkflowStatus { return this._status; }
  get currentVersionId(): string | undefined { return this._currentVersionId; }
  get updatedAt(): Date { return this._updatedAt; }

  activate(): Workflow {
    if (this._status === 'archived') {
      throw new Error('Cannot activate an archived workflow');
    }
    this._status = 'active';
    this._updatedAt = new Date();
    return this;
  }

  archive(): Workflow {
    this._status = 'archived';
    this._updatedAt = new Date();
    return this;
  }

  draft(): Workflow {
    if (this._status === 'archived') {
      throw new Error('Cannot revert an archived workflow to draft');
    }
    this._status = 'draft';
    this._updatedAt = new Date();
    return this;
  }

  publishVersion(versionId: string): Workflow {
    this._currentVersionId = versionId;
    this._status = 'active';
    this._updatedAt = new Date();
    return this;
  }

  isActive(): boolean { return this._status === 'active'; }
  isDraft(): boolean { return this._status === 'draft'; }
  isArchived(): boolean { return this._status === 'archived'; }

  canExecute(): boolean {
    return this._status === 'active' && this._currentVersionId !== undefined;
  }

  toJSON(): WorkflowProps {
    return {
      id: this.id,
      name: this.name,
      organizationId: this.organizationId,
      description: this.description,
      status: this._status,
      currentVersionId: this._currentVersionId,
      createdAt: this.createdAt,
      updatedAt: this._updatedAt,
    };
  }
}
