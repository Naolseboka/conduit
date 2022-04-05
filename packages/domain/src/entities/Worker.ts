export type WorkerStatus = 'idle' | 'busy' | 'draining' | 'offline';

export interface WorkerProps {
  id: string;
  poolId: string;
  hostname: string;
  pid: number;
  status: WorkerStatus;
  currentJobId?: string;
  registeredAt: Date;
  lastHeartbeatAt: Date;
  completedCount: number;
  failedCount: number;
  maxConcurrency: number;
}

export class Worker {
  readonly id: string;
  readonly poolId: string;
  readonly hostname: string;
  readonly pid: number;
  private _status: WorkerStatus;
  private _currentJobId: string | undefined;
  readonly registeredAt: Date;
  private _lastHeartbeatAt: Date;
  private _completedCount: number;
  private _failedCount: number;
  readonly maxConcurrency: number;

  constructor(props: WorkerProps) {
    this.id = props.id;
    this.poolId = props.poolId;
    this.hostname = props.hostname;
    this.pid = props.pid;
    this._status = props.status;
    this._currentJobId = props.currentJobId;
    this.registeredAt = props.registeredAt;
    this._lastHeartbeatAt = props.lastHeartbeatAt;
    this._completedCount = props.completedCount;
    this._failedCount = props.failedCount;
    this.maxConcurrency = props.maxConcurrency;
  }

  get status(): WorkerStatus { return this._status; }
  get currentJobId(): string | undefined { return this._currentJobId; }
  get lastHeartbeatAt(): Date { return this._lastHeartbeatAt; }
  get completedCount(): number { return this._completedCount; }
  get failedCount(): number { return this._failedCount; }

  heartbeat(): void {
    this._lastHeartbeatAt = new Date();
  }

  assignJob(jobId: string): void {
    this._currentJobId = jobId;
    this._status = 'busy';
  }

  releaseJob(succeeded: boolean): void {
    this._currentJobId = undefined;
    if (succeeded) {
      this._completedCount += 1;
    } else {
      this._failedCount += 1;
    }
    if (this._status === 'busy') {
      this._status = 'idle';
    }
  }

  drain(): void {
    this._status = 'draining';
  }

  markOffline(): void {
    this._status = 'offline';
  }

  markIdle(): void {
    if (this._status !== 'offline') {
      this._status = 'idle';
    }
  }

  /**
   * BUG-3: Uses >= instead of > for stale threshold — marks workers offline one interval too early.
   * Worker with heartbeat exactly at the threshold boundary is incorrectly marked stale.
   */
  isStale(staleThresholdMs: number, now: Date = new Date()): boolean {
    const elapsedMs = now.getTime() - this._lastHeartbeatAt.getTime();
    return elapsedMs >= staleThresholdMs;
  }

  isAvailable(): boolean {
    return this._status === 'idle';
  }

  successRate(): number {
    const total = this._completedCount + this._failedCount;
    if (total === 0) return 1.0;
    return this._completedCount / total;
  }

  toJSON(): WorkerProps {
    return {
      id: this.id,
      poolId: this.poolId,
      hostname: this.hostname,
      pid: this.pid,
      status: this._status,
      currentJobId: this._currentJobId,
      registeredAt: this.registeredAt,
      lastHeartbeatAt: this._lastHeartbeatAt,
      completedCount: this._completedCount,
      failedCount: this._failedCount,
      maxConcurrency: this.maxConcurrency,
    };
  }
}
