import { AuditEvent } from './AuditEvent.js';

export interface FormattedAuditLog {
  id: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  timestamp: string;
  actor: string;
  resource: string;
  details: Record<string, unknown>;
}

export class AuditFormatter {
  format(event: AuditEvent): FormattedAuditLog {
    return {
      id: event.id,
      message: this._getMessage(event),
      severity: this._getSeverity(event),
      timestamp: event.createdAt.toISOString(),
      actor: event.actorId ?? 'system',
      resource: `${event.resourceType}/${event.resourceId}`,
      details: event.metadata ?? {},
    };
  }

  private _getMessage(event: AuditEvent): string {
    const actor = event.actorId ? `User ${event.actorId}` : 'System';
    const resource = `${event.resourceType} ${event.resourceId}`;
    switch (event.action) {
      case 'workflow.created': return `${actor} created workflow ${resource}`;
      case 'workflow.deleted': return `${actor} deleted workflow ${resource}`;
      case 'workflow.archived': return `${actor} archived workflow ${resource}`;
      case 'execution.triggered': return `Execution ${resource} triggered`;
      case 'execution.cancelled': return `Execution ${resource} cancelled`;
      case 'schedule.activated': return `${actor} activated schedule ${resource}`;
      case 'api_key.revoked': return `${actor} revoked API key ${resource}`;
      default: return `${event.action} on ${resource}`;
    }
  }

  private _getSeverity(event: AuditEvent): 'info' | 'warning' | 'critical' {
    switch (event.action) {
      case 'api_key.revoked':
      case 'workflow.deleted':
        return 'warning';
      default:
        return 'info';
    }
  }
}
