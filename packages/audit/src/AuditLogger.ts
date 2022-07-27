import { AuditEventData, AuditEvent } from './AuditEvent';
import { generateId } from '@conduit/shared';
import { IAuditRepository } from '@conduit/repositories';

export interface AuditLoggerConfig {
  batchSize?: number;
  flushIntervalMs?: number;
}

export class AuditLogger {
  private buffer: Array<Omit<AuditEvent, 'id' | 'createdAt'>> = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly repo: IAuditRepository,
    private readonly config: AuditLoggerConfig = {}
  ) {}

  async log(data: AuditEventData): Promise<AuditEvent> {
    const event: AuditEvent = {
      ...data,
      id: generateId('audit'),
      createdAt: new Date(),
    };

    await this.repo.log({
      orgId: event.orgId,
      actorId: event.actorId,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId,
      payload: {
        before: event.before,
        after: event.after,
        metadata: event.metadata,
        ipAddress: event.ipAddress,
        userAgent: event.userAgent,
      },
    });

    return event;
  }

  /**
   * Logs multiple audit events in bulk.
   *
   * BUG-10: All events in a bulk operation get the same createdAt timestamp (new Date() called once).
   * When querying audit logs sorted by createdAt, the ordering within a bulk operation is ambiguous.
   * Fix: each event should get its own unique timestamp, or use a sequence number.
   */
  async bulkLog(events: AuditEventData[]): Promise<AuditEvent[]> {
    // BUG-10: single timestamp for all bulk events
    const now = new Date();

    const auditEvents: AuditEvent[] = events.map(data => ({
      ...data,
      id: generateId('audit'),
      createdAt: now, // BUG-10: all events share the same ms timestamp
    }));

    await this.repo.bulkLog(
      auditEvents.map(e => ({
        orgId: e.orgId,
        actorId: e.actorId,
        action: e.action,
        resourceType: e.resourceType,
        resourceId: e.resourceId,
        payload: {
          before: e.before,
          after: e.after,
          metadata: e.metadata,
        },
      }))
    );

    return auditEvents;
  }

  startBuffering(): void {
    const flushInterval = this.config.flushIntervalMs ?? 5000;
    this.flushTimer = setInterval(() => this.flush(), flushInterval);
  }

  stopBuffering(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  async logWorkflowCreated(workflowId: string, actorId: string, orgId: string): Promise<AuditEvent> {
    return this.log({
      orgId,
      actorId,
      action: 'workflow.created',
      resourceType: 'workflow',
      resourceId: workflowId,
    });
  }

  async logRunStarted(runId: string, workflowId: string, orgId: string): Promise<AuditEvent> {
    return this.log({
      orgId,
      actorId: 'system',
      action: 'execution.triggered',
      resourceType: 'execution',
      resourceId: runId,
      metadata: { workflowId },
    });
  }

  async logPermissionDenied(
    actorId: string,
    permission: string,
    resourceId: string,
    orgId: string,
  ): Promise<AuditEvent> {
    return this.log({
      orgId,
      actorId,
      action: 'api_key.revoked',
      resourceType: 'organization',
      resourceId,
      metadata: { permission, deniedResourceId: resourceId },
    });
  }

  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return;
    const toFlush = this.buffer.splice(0, this.config.batchSize ?? 100);
    await this.repo.bulkLog(
      toFlush.map(e => ({
        orgId: e.orgId,
        actorId: e.actorId,
        action: e.action,
        resourceType: e.resourceType,
        resourceId: e.resourceId,
        payload: {},
      }))
    );
  }
}
