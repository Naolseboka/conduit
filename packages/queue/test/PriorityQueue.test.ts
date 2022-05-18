import { describe, it, expect } from 'vitest';
import { PriorityQueue } from '../src/PriorityQueue.js';
import { QueueItem } from '../src/QueueItem.js';

function makeItem(priority: number, runId = 'run_1'): QueueItem {
  return QueueItem.create({
    runId,
    workflowId: 'wf_1',
    organizationId: 'org_1',
    priority,
    payload: {},
    maxAttempts: 3,
  });
}

describe('PriorityQueue', () => {
  it('starts empty', () => {
    const pq = new PriorityQueue();
    expect(pq.isEmpty).toBe(true);
    expect(pq.size).toBe(0);
  });

  it('dequeues highest priority first', () => {
    const pq = new PriorityQueue();
    pq.enqueue(makeItem(5, 'run_a'));
    pq.enqueue(makeItem(10, 'run_b'));
    pq.enqueue(makeItem(1, 'run_c'));

    const first = pq.dequeue();
    expect(first?.priority).toBe(10);
    const second = pq.dequeue();
    expect(second?.priority).toBe(5);
    const third = pq.dequeue();
    expect(third?.priority).toBe(1);
  });

  it('returns undefined when empty', () => {
    const pq = new PriorityQueue();
    expect(pq.dequeue()).toBeUndefined();
  });

  it('drains all items in priority order', () => {
    const pq = new PriorityQueue();
    [3, 1, 5, 2, 4].forEach(p => pq.enqueue(makeItem(p)));
    const items = pq.drain();
    const priorities = items.map(i => i.priority);
    expect(priorities[0]).toBe(5);
    expect(priorities[priorities.length - 1]).toBe(1);
  });

  it('reports size correctly', () => {
    const pq = new PriorityQueue();
    pq.enqueue(makeItem(5));
    pq.enqueue(makeItem(3));
    expect(pq.size).toBe(2);
    pq.dequeue();
    expect(pq.size).toBe(1);
  });

  it('peek does not remove item', () => {
    const pq = new PriorityQueue();
    pq.enqueue(makeItem(8));
    pq.peek();
    expect(pq.size).toBe(1);
  });

  // NOTE: The following test documents the known starvation bug (TASK-003).
  // Equal-priority items do NOT maintain FIFO ordering due to >= in comparator.
  it('equal-priority items do not maintain strict insertion order (known bug TASK-003)', () => {
    const pq = new PriorityQueue();
    const first = makeItem(5, 'run_first');
    const second = makeItem(5, 'run_second');
    pq.enqueue(first);
    pq.enqueue(second);

    // With the >= bug, dequeue order is non-deterministic for equal priorities
    const result = [pq.dequeue(), pq.dequeue()].map(i => i?.runId);
    // Both items should be present, but order is not guaranteed (bug)
    expect(result).toContain('run_first');
    expect(result).toContain('run_second');
  });

  // TODO: add stress test with 10000 items to verify heap stability
});
