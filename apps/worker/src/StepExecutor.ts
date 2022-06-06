import { EventEmitter } from 'events';
import { StepDefinition } from '@conduit/domain';

export interface StepExecutionContext {
  stepRunId: string;
  runId: string;
  workflowId: string;
  workerId: string;
  input: Record<string, unknown>;
}

export interface StepResult {
  output: Record<string, unknown>;
  durationMs: number;
}

export type StepHandler = (
  definition: StepDefinition,
  ctx: StepExecutionContext,
) => Promise<{ output: Record<string, unknown> }>;

/**
 * Executes individual workflow steps by dispatching to registered handlers.
 * Supports pluggable step types: http, sql, script, notification, etc.
 *
 * NOTE: Step handlers are registered on startup and are not dynamically loadable.
 * See TASK for plugin architecture improvements.
 */
export class StepExecutor extends EventEmitter {
  private readonly _handlers: Map<string, StepHandler> = new Map();

  registerHandler(type: string, handler: StepHandler): void {
    this._handlers.set(type, handler);
  }

  async execute(
    definition: StepDefinition,
    ctx: StepExecutionContext,
  ): Promise<StepResult> {
    const handler = this._handlers.get(definition.type) ?? this._handlers.get('*');

    if (!handler) {
      throw new Error(`No handler registered for step type: ${definition.type}`);
    }

    const start = Date.now();
    this.emit('step:started', { stepRunId: ctx.stepRunId, type: definition.type });

    try {
      const result = await handler(definition, ctx);
      const durationMs = Date.now() - start;

      this.emit('step:completed', { stepRunId: ctx.stepRunId, durationMs });

      /**
       * BUG (TASK-010): STEP_RETRY event is never emitted here.
       * AuditLogger has the STEP_RETRY event type defined but StepExecutor
       * does not call auditLogger.log() with type='STEP_RETRY' when a step
       * is being retried. Audit trails for retried steps are incomplete.
       *
       * Fix: emit STEP_RETRY audit event before rescheduling a step.
       * The audit call is missing from the retry path entirely.
       */

      return { ...result, durationMs };
    } catch (err) {
      const durationMs = Date.now() - start;
      this.emit('step:failed', { stepRunId: ctx.stepRunId, error: err, durationMs });
      throw err;
    }
  }

  hasHandler(type: string): boolean {
    return this._handlers.has(type) || this._handlers.has('*');
  }

  getRegisteredTypes(): string[] {
    return [...this._handlers.keys()];
  }
}

// Default handlers
export function registerDefaultHandlers(executor: StepExecutor): void {
  executor.registerHandler('http', async (def, ctx) => {
    const url = String(def.config['url'] ?? '').replace(/\${([^}]+)}/g, (_, key) => {
      return String(ctx.input[key] ?? process.env[key] ?? '');
    });

    const response = await fetch(url, {
      method: String(def.config['method'] ?? 'GET'),
      headers: { 'Content-Type': 'application/json', ...(def.config['headers'] as any ?? {}) },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${await response.text()}`);
    }

    const data = await response.json().catch(() => ({}));
    return { output: { statusCode: response.status, data } };
  });

  executor.registerHandler('notification', async (def, _ctx) => {
    // Simplified — real implementation would call NotificationService
    console.error('[StepExecutor] Notification step: stub implementation');
    return { output: { sent: true, template: def.config['template'] } };
  });

  // sql and script handlers would connect to external services
  executor.registerHandler('sql', async (def, _ctx) => {
    console.error('[StepExecutor] SQL step: stub — requires DB connection configuration');
    return { output: { rowsAffected: 0, query: def.config['query'] } };
  });

  executor.registerHandler('script', async (def, _ctx) => {
    console.error('[StepExecutor] Script step: stub — requires script runner');
    return { output: { exitCode: 0, script: def.config['script'] } };
  });
}
