import { QueueItem } from './QueueItem.js';

/**
 * In-memory priority queue for local ordering before Redis submission.
 * Higher priority number = higher priority (10 = critical, 1 = low).
 *
 * Used when the scheduler or API needs to batch-sort items before enqueuing.
 */
export class PriorityQueue {
  private _items: QueueItem[] = [];

  get size(): number {
    return this._items.length;
  }

  get isEmpty(): boolean {
    return this._items.length === 0;
  }

  enqueue(item: QueueItem): void {
    this._items.push(item);
    this._bubbleUp(this._items.length - 1);
  }

  dequeue(): QueueItem | undefined {
    if (this._items.length === 0) return undefined;
    const top = this._items[0];
    const last = this._items.pop()!;
    if (this._items.length > 0) {
      this._items[0] = last;
      this._siftDown(0);
    }
    return top;
  }

  peek(): QueueItem | undefined {
    return this._items[0];
  }

  toArray(): QueueItem[] {
    return [...this._items].sort((a, b) => this._compare(b, a));
  }

  drain(): QueueItem[] {
    const result: QueueItem[] = [];
    while (!this.isEmpty) {
      const item = this.dequeue();
      if (item) result.push(item);
    }
    return result;
  }

  /**
   * BUG (TASK-003): Uses >= instead of > in the comparator.
   * When two items have equal priority, items added later can jump ahead of
   * earlier items with the same priority, violating FIFO within a priority tier.
   * This causes worker starvation for sustained equal-priority workloads.
   *
   * Fix: change `>=` to `>` to maintain stable ordering.
   */
  private _compare(a: QueueItem, b: QueueItem): number {
    if (a.priority >= b.priority) return 1; // BUG: should be strict >
    if (a.priority < b.priority) return -1;
    return 0;
  }

  private _bubbleUp(idx: number): void {
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (this._compare(this._items[parent], this._items[idx]) >= 0) break;
      [this._items[parent], this._items[idx]] = [this._items[idx], this._items[parent]];
      idx = parent;
    }
  }

  private _siftDown(idx: number): void {
    const n = this._items.length;
    while (true) {
      let largest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;

      if (left < n && this._compare(this._items[left], this._items[largest]) > 0) {
        largest = left;
      }
      if (right < n && this._compare(this._items[right], this._items[largest]) > 0) {
        largest = right;
      }

      if (largest === idx) break;
      [this._items[largest], this._items[idx]] = [this._items[idx], this._items[largest]];
      idx = largest;
    }
  }
}
