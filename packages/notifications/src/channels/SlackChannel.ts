export interface SlackConfig {
  webhookUrl: string;
  defaultChannel?: string;
  username?: string;
  iconEmoji?: string;
}

export interface SlackMessage {
  channel?: string;
  text: string;
  blocks?: SlackBlock[];
  attachments?: SlackAttachment[];
}

export interface SlackBlock {
  type: string;
  text?: { type: string; text: string };
  fields?: Array<{ type: string; text: string }>;
}

export interface SlackAttachment {
  color?: string;
  title?: string;
  text?: string;
  fields?: Array<{ title: string; value: string; short?: boolean }>;
  footer?: string;
  ts?: number;
}

export interface SlackDeliveryResult {
  success: boolean;
  errorMessage?: string;
}

export class SlackChannel {
  constructor(private readonly config: SlackConfig) {}

  async deliver(message: SlackMessage): Promise<SlackDeliveryResult> {
    const payload = {
      username: this.config.username ?? 'Conduit',
      icon_emoji: this.config.iconEmoji ?? ':robot_face:',
      channel: message.channel ?? this.config.defaultChannel,
      text: message.text,
      blocks: message.blocks,
      attachments: message.attachments,
    };

    try {
      const response = await fetch(this.config.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = await response.text();
        return { success: false, errorMessage: `Slack API error: ${response.status} ${body}` };
      }

      return { success: true };
    } catch (err: unknown) {
      return { success: false, errorMessage: err instanceof Error ? err.message : String(err) };
    }
  }

  buildExecutionFailureMessage(workflowId: string, executionId: string, error: string): SlackMessage {
    return {
      text: `:red_circle: Workflow execution failed: *${workflowId}*`,
      attachments: [
        {
          color: 'danger',
          title: `Execution ${executionId}`,
          fields: [
            { title: 'Workflow', value: workflowId, short: true },
            { title: 'Execution', value: executionId, short: true },
            { title: 'Error', value: error, short: false },
          ],
          footer: 'Conduit',
          ts: Math.floor(Date.now() / 1000),
        },
      ],
    };
  }
}
