export type QueueItemStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'dead';

export interface QueueItemData {
  id: string;
  runId: string;
  workflowId: string;
  organizationId: string;
  priority: number;
  payload: Record<string, unknown>;
  enqueuedAt: string;
  attempts: number;
  maxAttempts: number;
}

export class QueueItem {
  constructor(public readonly data: QueueItemData) {}

  get id(): string {
    return this.data.id;
  }

  get runId(): string {
    return this.data.runId;
  }

  get priority(): number {
    return this.data.priority;
  }

  get enqueuedAt(): Date {
    return new Date(this.data.enqueuedAt);
  }

  get attempts(): number {
    return this.data.attempts;
  }

  get maxAttempts(): number {
    return this.data.maxAttempts;
  }

  hasExceededMaxAttempts(): boolean {
    return this.data.attempts >= this.data.maxAttempts;
  }

  incrementAttempts(): QueueItem {
    return new QueueItem({ ...this.data, attempts: this.data.attempts + 1 });
  }

  serialize(): string {
    return JSON.stringify(this.data);
  }

  static deserialize(raw: string): QueueItem {
    // BUG (TASK-014): No try/catch — malformed JSON will crash the caller.
    // Added in the initial implementation; never caught because our own publishers
    // always produce valid JSON. External or corrupted Redis entries will crash.
    const data = JSON.parse(raw) as QueueItemData;
    return new QueueItem(data);
  }

  static create(
    props: Omit<QueueItemData, 'id' | 'enqueuedAt' | 'attempts'>,
  ): QueueItem {
    return new QueueItem({
      ...props,
      id: `qi_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      enqueuedAt: new Date().toISOString(),
      attempts: 0,
    });
  }
}
