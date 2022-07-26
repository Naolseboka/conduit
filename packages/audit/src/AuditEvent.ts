export type AuditAction =
  | 'workflow.created'
  | 'workflow.updated'
  | 'workflow.published'
  | 'workflow.archived'
  | 'workflow.deleted'
  | 'execution.triggered'
  | 'execution.cancelled'
  | 'schedule.created'
  | 'schedule.updated'
  | 'schedule.deleted'
  | 'schedule.activated'
  | 'schedule.deactivated'
  | 'api_key.created'
  | 'api_key.rotated'
  | 'api_key.revoked'
  | 'user.invited'
  | 'user.removed';

export type AuditResourceType =
  | 'workflow'
  | 'execution'
  | 'schedule'
  | 'api_key'
  | 'user'
  | 'organization';

export interface AuditEventData {
  orgId: string;
  actorId: string;
  action: AuditAction;
  resourceType: AuditResourceType;
  resourceId: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export interface AuditEvent extends AuditEventData {
  id: string;
  createdAt: Date;
}

export function buildAuditEvent(data: AuditEventData, id: string, createdAt: Date): AuditEvent {
  return { ...data, id, createdAt };
}
