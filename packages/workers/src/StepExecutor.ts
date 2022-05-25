import { Job } from '@conduit/domain';
import { StepDefinition } from '@conduit/domain';

export interface StepExecutionContext {
  executionId: string;
  workflowId: string;
  stepName: string;
  /**
   * BUG-14: Full execution input is passed to each step instead of step-scoped input.
   * Parallel steps can read each other's input data, which is a data isolation issue.
   */
  input: Record<string, unknown>;
  previousOutputs: Record<string, Record<string, unknown>>;
  attemptNumber: number;
  timeoutMs?: number;
}

export interface StepResult {
  output: Record<string, unknown>;
  durationMs: number;
  success: boolean;
  errorMessage?: string;
}

export type StepHandler = (context: StepExecutionContext) => Promise<Record<string, unknown>>;

export class StepExecutor {
  private readonly handlers: Map<string, StepHandler> = new Map();
  private readonly defaultTimeoutMs: number;

  constructor(defaultTimeoutMs: number = 300_000) {
    this.defaultTimeoutMs = defaultTimeoutMs;
  }

  registerHandler(stepType: string, handler: StepHandler): void {
    this.handlers.set(stepType, handler);
  }

  /**
   * Executes a step. BUG-14: passes full execution.input to each step context
   * instead of scoping the input to only this step's declared inputs.
   */
  async execute(job: Job, stepDef: StepDefinition, executionInput: Record<string, unknown>, previousOutputs: Record<string, Record<string, unknown>>): Promise<StepResult> {
    const handler = this.handlers.get(stepDef.type);
    if (!handler) {
      throw new Error(`No handler registered for step type: ${stepDef.type}`);
    }

    const timeoutMs = stepDef.timeoutMs ?? stepDef.timeout ?? this.defaultTimeoutMs;
    const startedAt = Date.now();

    const context: StepExecutionContext = {
      executionId: job.executionId,
      workflowId: '',
      stepName: job.stepName,
      // BUG-14: should be scoped input for this step only, e.g. executionInput[stepDef.name]
      input: executionInput,
      previousOutputs,
      attemptNumber: job.attemptNumber,
      timeoutMs,
    };

    try {
      const outputPromise = handler(context);
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Step timed out after ${timeoutMs}ms`)), timeoutMs)
      );

      const output = await Promise.race([outputPromise, timeoutPromise]);
      const durationMs = Date.now() - startedAt;

      return { output, durationMs, success: true };
    } catch (err: unknown) {
      const durationMs = Date.now() - startedAt;
      const errorMessage = err instanceof Error ? err.message : String(err);
      return {
        output: {},
        durationMs,
        success: false,
        errorMessage,
      };
    }
  }

  getRegisteredTypes(): string[] {
    return Array.from(this.handlers.keys());
  }
}
