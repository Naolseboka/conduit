import type { Redis } from 'ioredis';

export interface LockOptions {
  ttlMs?: number;
  retryCount?: number;
  retryDelayMs?: number;
}

export interface AcquiredLock {
  scheduleId: string;
  token: string;
  acquiredAt: Date;
  expiresAt: Date;
}

/**
 * Distributed lock for schedule execution using Redis SET NX.
 *
 * BUG-12: Lock TTL is 30s but the scheduler tick interval is 60s.
 * On a single-node setup, the lock expires before the next tick checks it,
 * creating a gap window where no scheduler holds the lock — schedule runs can be missed.
 */
export class ScheduleLock {
  private readonly keyPrefix: string;
  private readonly lockTtlMs: number;

  constructor(
    private readonly redis: Redis,
    keyPrefix: string = 'schedlock',
    lockTtlMs: number = 30_000 // BUG-12: should be >= tick interval (60s)
  ) {
    this.keyPrefix = keyPrefix;
    this.lockTtlMs = lockTtlMs;
  }

  private lockKey(scheduleId: string): string {
    return `${this.keyPrefix}:${scheduleId}`;
  }

  async acquire(scheduleId: string, token: string, opts?: LockOptions): Promise<AcquiredLock | null> {
    const ttl = opts?.ttlMs ?? this.lockTtlMs;
    const key = this.lockKey(scheduleId);

    const result = await this.redis.set(key, token, 'PX', ttl, 'NX');
    if (result !== 'OK') return null;

    const now = new Date();
    return {
      scheduleId,
      token,
      acquiredAt: now,
      expiresAt: new Date(now.getTime() + ttl),
    };
  }

  async release(scheduleId: string, token: string): Promise<boolean> {
    const key = this.lockKey(scheduleId);
    const luaScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    const result = await this.redis.eval(luaScript, 1, key, token) as number;
    return result === 1;
  }

  async isLocked(scheduleId: string): Promise<boolean> {
    const val = await this.redis.get(this.lockKey(scheduleId));
    return val !== null;
  }

  async getLockHolder(scheduleId: string): Promise<string | null> {
    return this.redis.get(this.lockKey(scheduleId));
  }

  async extendLock(scheduleId: string, token: string, additionalMs: number): Promise<boolean> {
    const key = this.lockKey(scheduleId);
    const luaScript = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("pexpire", KEYS[1], ARGV[2])
      else
        return 0
      end
    `;
    const result = await this.redis.eval(luaScript, 1, key, token, String(additionalMs)) as number;
    return result === 1;
  }

  async acquireWithRetry(
    scheduleId: string,
    token: string,
    opts?: LockOptions
  ): Promise<AcquiredLock | null> {
    const retryCount = opts?.retryCount ?? 3;
    const retryDelay = opts?.retryDelayMs ?? 200;

    for (let attempt = 0; attempt <= retryCount; attempt++) {
      const lock = await this.acquire(scheduleId, token, opts);
      if (lock) return lock;
      if (attempt < retryCount) {
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }
    }
    return null;
  }
}
