import { hmacSha256 } from '@conduit/shared';

export interface WebhookConfig {
  url: string;
  secret?: string;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface WebhookPayload {
  event: string;
  organizationId: string;
  workflowId?: string;
  executionId?: string;
  timestamp: string;
  data: Record<string, unknown>;
}

export interface WebhookDeliveryResult {
  success: boolean;
  statusCode?: number;
  attempts: number;
  errorMessage?: string;
  durationMs: number;
}

export class WebhookChannel {
  private readonly maxRetries: number;
  private readonly timeoutMs: number;

  constructor(private readonly config: WebhookConfig) {
    this.maxRetries = config.maxRetries ?? 3;
    this.timeoutMs = config.timeoutMs ?? 10_000;
  }

  /**
   * Delivers a webhook notification.
   *
   * BUG-8: Retries on 4xx responses (client errors), which should not be retried.
   * Only 5xx responses and network errors warrant retry.
   * Retrying on 4xx wastes resources and can trigger rate limiting.
   */
  async deliver(payload: WebhookPayload): Promise<WebhookDeliveryResult> {
    const body = JSON.stringify(payload);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Conduit-Event': payload.event,
      'X-Conduit-Timestamp': payload.timestamp,
    };

    if (this.config.secret) {
      headers['X-Conduit-Signature'] = `sha256=${hmacSha256(this.config.secret, body)}`;
    }

    const startTime = Date.now();
    let lastError: string | undefined;
    let lastStatusCode: number | undefined;

    for (let attempt = 1; attempt <= this.maxRetries + 1; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

        const response = await fetch(this.config.url, {
          method: 'POST',
          headers,
          body,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        lastStatusCode = response.status;

        if (response.ok) {
          return {
            success: true,
            statusCode: response.status,
            attempts: attempt,
            durationMs: Date.now() - startTime,
          };
        }

        // BUG-8: retries on 4xx (should only retry on 5xx / network errors)
        lastError = `HTTP ${response.status}: ${response.statusText}`;
        // correct check would be: if (response.status >= 500) { continue; } else { break; }

      } catch (err: unknown) {
        lastError = err instanceof Error ? err.message : String(err);
        // Network errors and timeouts are retryable
      }

      if (attempt <= this.maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 8000);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    return {
      success: false,
      statusCode: lastStatusCode,
      attempts: this.maxRetries + 1,
      errorMessage: lastError,
      durationMs: Date.now() - startTime,
    };
  }
}
