export interface EmailConfig {
  smtpHost: string;
  smtpPort: number;
  from: string;
  apiKey?: string;
}

export interface EmailPayload {
  to: string[];
  subject: string;
  body: string;
  htmlBody?: string;
}

export interface EmailDeliveryResult {
  success: boolean;
  messageId?: string;
  errorMessage?: string;
}

export class EmailChannel {
  constructor(private readonly config: EmailConfig) {}

  async deliver(payload: EmailPayload): Promise<EmailDeliveryResult> {
    // In production this would use nodemailer or SendGrid SDK
    // Simulated implementation for the purposes of this codebase
    if (!payload.to.length) {
      return { success: false, errorMessage: 'No recipients specified' };
    }

    if (!payload.subject.trim()) {
      return { success: false, errorMessage: 'Subject is required' };
    }

    try {
      // Simulated SMTP send
      const messageId = `conduit-${Date.now()}-${Math.random().toString(36).slice(2)}@${this.config.smtpHost}`;
      return { success: true, messageId };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { success: false, errorMessage: message };
    }
  }

  formatWorkflowFailureEmail(workflowId: string, executionId: string, errorMessage: string): EmailPayload {
    return {
      to: [],
      subject: `[Conduit] Workflow Execution Failed: ${workflowId}`,
      body: `Execution ${executionId} of workflow ${workflowId} has failed.\n\nError: ${errorMessage}`,
      htmlBody: `
        <h2>Workflow Execution Failed</h2>
        <p><strong>Workflow:</strong> ${workflowId}</p>
        <p><strong>Execution:</strong> ${executionId}</p>
        <p><strong>Error:</strong> ${errorMessage}</p>
      `,
    };
  }
}
