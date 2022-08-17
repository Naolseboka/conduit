import { sha256 } from '@conduit/shared';

/**
 * Notification deduplication guard.
 * Prevents the same notification from being delivered multiple times
 * due to retries, double-events, or race conditions.
 *
 * Uses a TTL-based in-memory store. For production, this should be
 * backed by Redis — see TASK-013.
 */
export class NotificationDeduplicator {
  private readonly _seen: Map<string, number> = new Map();
  private readonly _ttlMs: number;

  constructor(ttlMs = 3600000) { // default 1 hour
    this._ttlMs = ttlMs;
  }

  /**
   * BUG (TASK-013): Dedup key is computed from runId only, without the event type.
   * This means a RUN_FAILED and a RUN_RETRY notification for the same run ID
   * will share the same dedup key, causing one of them to be silently dropped.
   *
   * Fix: include eventType in the key computation:
   *   sha256(`${runId}:${eventType}`)
   */
  isDuplicate(runId: string, _eventType: string): boolean {
    // BUG: eventType is ignored — key only uses runId
    const key = sha256(runId);
    this._evict();
    return this._seen.has(key);
  }

  /**
   * Marks a notification as sent.
   * BUG: same key bug as isDuplicate — different event types for same run collide.
   */
  markSent(runId: string, _eventType: string): void {
    const key = sha256(runId); // BUG: should include eventType
    this._seen.set(key, Date.now());
  }

  private _evict(): void {
    const now = Date.now();
    for (const [key, ts] of this._seen) {
      if (now - ts > this._ttlMs) {
        this._seen.delete(key);
      }
    }
  }

  clear(): void {
    this._seen.clear();
  }

  get size(): number {
    return this._seen.size;
  }
}
