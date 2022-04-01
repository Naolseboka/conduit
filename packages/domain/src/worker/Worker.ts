import { Entity } from '../common/Entity.js';
import { WorkerStatus } from '../common/types.js';

export interface WorkerCapabilities {
  stepTypes: string[];
  maxConcurrency: number;
  tags?: string[];
}

export interface WorkerProps {
  id: string;
  name: string;
  hostname: string;
  status: WorkerStatus;
  lastHeartbeatAt: Date;
  capabilities: WorkerCapabilities;
  organizationId: string;
  registeredAt: Date;
}

export class Worker extends Entity<WorkerProps> {
  get name(): string {
    return this._props.name;
  }

  get hostname(): string {
    return this._props.hostname;
  }

  get status(): WorkerStatus {
    return this._props.status;
  }

  get lastHeartbeatAt(): Date {
    return this._props.lastHeartbeatAt;
  }

  get capabilities(): WorkerCapabilities {
    return { ...this._props.capabilities };
  }

  get organizationId(): string {
    return this._props.organizationId;
  }

  isAlive(staleTtlMs: number): boolean {
    return Date.now() - this._props.lastHeartbeatAt.getTime() < staleTtlMs;
  }

  canHandle(stepType: string): boolean {
    return this._props.capabilities.stepTypes.includes(stepType) ||
      this._props.capabilities.stepTypes.includes('*');
  }

  heartbeat(): Worker {
    return new Worker({ ...this._props, lastHeartbeatAt: new Date(), status: 'ACTIVE' });
  }

  drain(): Worker {
    return new Worker({ ...this._props, status: 'DRAINING' });
  }

  offline(): Worker {
    return new Worker({ ...this._props, status: 'OFFLINE' });
  }

  static create(
    props: Omit<WorkerProps, 'id' | 'registeredAt'>,
  ): Worker {
    return new Worker({
      ...props,
      id: Entity.generateId('worker'),
      registeredAt: new Date(),
    });
  }

  toJSON(): WorkerProps {
    return { ...this._props };
  }
}
