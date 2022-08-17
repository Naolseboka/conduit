export type NotificationChannel = 'email' | 'webhook' | 'slack';
export type NotificationEventType =
  | 'execution.completed'
  | 'execution.failed'
  | 'execution.cancelled'
  | 'schedule.missed'
  | 'worker.offline'
  | 'queue.depth.critical';

export interface NotificationRule {
  id: string;
  orgId: string;
  workflowId?: string;
  eventType: NotificationEventType;
  channel: NotificationChannel;
  config: Record<string, unknown>;
  isActive: boolean;
}

export interface NotificationEvent {
  type: NotificationEventType;
  organizationId: string;
  workflowId?: string;
  executionId?: string;
  payload: Record<string, unknown>;
  timestamp: Date;
}

export class NotificationRouter {
  private rules: NotificationRule[] = [];

  loadRules(rules: NotificationRule[]): void {
    this.rules = rules;
  }

  matchRules(event: NotificationEvent): NotificationRule[] {
    return this.rules.filter(rule => {
      if (!rule.isActive) return false;
      if (rule.orgId !== event.organizationId) return false;
      if (rule.eventType !== event.type) return false;
      if (rule.workflowId && rule.workflowId !== event.workflowId) return false;
      return true;
    });
  }

  groupByChannel(rules: NotificationRule[]): Map<NotificationChannel, NotificationRule[]> {
    const grouped = new Map<NotificationChannel, NotificationRule[]>();
    for (const rule of rules) {
      const list = grouped.get(rule.channel) ?? [];
      list.push(rule);
      grouped.set(rule.channel, list);
    }
    return grouped;
  }
}
