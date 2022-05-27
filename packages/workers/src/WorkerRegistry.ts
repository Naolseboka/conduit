import { Worker, WorkerStatus } from '@conduit/domain';
import { generateId } from '@conduit/shared';
import * as os from 'os';

export interface WorkerRegistration {
  poolId: string;
  maxConcurrency?: number;
  tags?: string[];
}

export interface RegistryEntry {
  worker: Worker;
  tags: string[];
  registeredAt: Date;
}

export class WorkerRegistry {
  private readonly entries: Map<string, RegistryEntry> = new Map();

  register(registration: WorkerRegistration): Worker {
    const worker = new Worker({
      id: generateId('worker'),
      poolId: registration.poolId,
      hostname: os.hostname(),
      pid: process.pid,
      status: 'idle',
      registeredAt: new Date(),
      lastHeartbeatAt: new Date(),
      completedCount: 0,
      failedCount: 0,
      maxConcurrency: registration.maxConcurrency ?? 1,
    });

    this.entries.set(worker.id, {
      worker,
      tags: registration.tags ?? [],
      registeredAt: new Date(),
    });

    return worker;
  }

  deregister(workerId: string): boolean {
    return this.entries.delete(workerId);
  }

  getWorker(workerId: string): Worker | undefined {
    return this.entries.get(workerId)?.worker;
  }

  getWorkersByPool(poolId: string): Worker[] {
    return Array.from(this.entries.values())
      .filter(e => e.worker.poolId === poolId)
      .map(e => e.worker);
  }

  getAvailableWorkers(poolId?: string): Worker[] {
    return Array.from(this.entries.values())
      .filter(e => {
        const matchesPool = poolId ? e.worker.poolId === poolId : true;
        return matchesPool && e.worker.isAvailable();
      })
      .map(e => e.worker);
  }

  heartbeat(workerId: string): boolean {
    const entry = this.entries.get(workerId);
    if (!entry) return false;
    entry.worker.heartbeat();
    return true;
  }

  pruneStale(staleThresholdMs: number): Worker[] {
    const now = new Date();
    const pruned: Worker[] = [];

    for (const [id, entry] of this.entries) {
      if (entry.worker.isStale(staleThresholdMs, now)) {
        entry.worker.markOffline();
        pruned.push(entry.worker);
        this.entries.delete(id);
      }
    }

    return pruned;
  }

  getAllWorkers(): Worker[] {
    return Array.from(this.entries.values()).map(e => e.worker);
  }

  getPoolStats(poolId: string): {
    total: number;
    idle: number;
    busy: number;
    draining: number;
    offline: number;
  } {
    const workers = this.getWorkersByPool(poolId);
    return {
      total: workers.length,
      idle: workers.filter(w => w.status === 'idle').length,
      busy: workers.filter(w => w.status === 'busy').length,
      draining: workers.filter(w => w.status === 'draining').length,
      offline: workers.filter(w => w.status === 'offline').length,
    };
  }
}
