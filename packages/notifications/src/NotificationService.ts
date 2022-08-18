import { NotificationRouter, NotificationEvent, NotificationRule } from './NotificationRouter';
import { WebhookChannel } from './channels/WebhookChannel';
import { EmailChannel } from './channels/EmailChannel';
import { SlackChannel } from './channels/SlackChannel';

export interface NotificationServiceConfig {
  email?: {
    smtpHost: string;
    smtpPort: number;
    from: string;
  };
}

export interface DeliveryRecord {
  ruleId: string;
  channel: string;
  event: string;
  success: boolean;
  attempts: number;
  errorMessage?: string;
  deliveredAt: Date;
}

export class NotificationService {
  private readonly router: NotificationRouter;

  constructor(
    private readonly config: NotificationServiceConfig = {}
  ) {
    this.router = new NotificationRouter();
  }

  loadRules(rules: NotificationRule[]): void {
    this.router.loadRules(rules);
  }

  async dispatch(event: NotificationEvent): Promise<DeliveryRecord[]> {
    const matchedRules = this.router.matchRules(event);
    const records: DeliveryRecord[] = [];

    await Promise.allSettled(
      matchedRules.map(async rule => {
        const record = await this.deliverViaRule(rule, event);
        records.push(record);
      })
    );

    return records;
  }

  private async deliverViaRule(rule: NotificationRule, event: NotificationEvent): Promise<DeliveryRecord> {
    const baseRecord: Omit<DeliveryRecord, 'success' | 'attempts' | 'errorMessage'> = {
      ruleId: rule.id,
      channel: rule.channel,
      event: event.type,
      deliveredAt: new Date(),
    };

    try {
      switch (rule.channel) {
        case 'webhook': {
          const channel = new WebhookChannel({
            url: rule.config['url'] as string,
            secret: rule.config['secret'] as string | undefined,
            maxRetries: rule.config['maxRetries'] as number | undefined,
          });
          const result = await channel.deliver({
            event: event.type,
            organizationId: event.organizationId,
            workflowId: event.workflowId,
            executionId: event.executionId,
            timestamp: event.timestamp.toISOString(),
            data: event.payload,
          });
          return {
            ...baseRecord,
            success: result.success,
            attempts: result.attempts,
            errorMessage: result.errorMessage,
          };
        }

        case 'email': {
          if (!this.config.email) {
            return { ...baseRecord, success: false, attempts: 1, errorMessage: 'Email not configured' };
          }
          const channel = new EmailChannel(this.config.email);
          const result = await channel.deliver({
            to: [rule.config['to'] as string],
            subject: `Conduit: ${event.type}`,
            body: JSON.stringify(event.payload, null, 2),
          });
          return { ...baseRecord, success: result.success, attempts: 1, errorMessage: result.errorMessage };
        }

        case 'slack': {
          const channel = new SlackChannel({ webhookUrl: rule.config['webhookUrl'] as string });
          const result = await channel.deliver({
            text: `Event: ${event.type} — org: ${event.organizationId}`,
          });
          return { ...baseRecord, success: result.success, attempts: 1, errorMessage: result.errorMessage };
        }

        default:
          return { ...baseRecord, success: false, attempts: 0, errorMessage: `Unknown channel: ${rule.channel}` };
      }
    } catch (err: unknown) {
      return {
        ...baseRecord,
        success: false,
        attempts: 1,
        errorMessage: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
