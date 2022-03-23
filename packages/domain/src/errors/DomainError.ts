export class DomainError extends Error {
  public readonly code: string;
  public readonly context?: Record<string, unknown>;

  constructor(message: string, code: string, context?: Record<string, unknown>) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.context = context;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class WorkflowNotFoundError extends DomainError {
  constructor(id: string) {
    super(`Workflow ${id} not found`, 'WORKFLOW_NOT_FOUND', { id });
  }
}

export class InvalidStatusTransitionError extends DomainError {
  constructor(from: string, to: string, entityType: string) {
    super(
      `Invalid status transition from '${from}' to '${to}' on ${entityType}`,
      'INVALID_STATUS_TRANSITION',
      { from, to, entityType }
    );
  }
}

export class ExecutionNotFoundError extends DomainError {
  constructor(id: string) {
    super(`Execution ${id} not found`, 'EXECUTION_NOT_FOUND', { id });
  }
}

export class JobNotFoundError extends DomainError {
  constructor(id: string) {
    super(`Job ${id} not found`, 'JOB_NOT_FOUND', { id });
  }
}

export class ScheduleConflictError extends DomainError {
  constructor(workflowId: string, cronExpression: string) {
    super(
      `Schedule conflict for workflow ${workflowId} with expression '${cronExpression}'`,
      'SCHEDULE_CONFLICT',
      { workflowId, cronExpression }
    );
  }
}

export class InvalidCronExpressionError extends DomainError {
  constructor(expression: string, reason?: string) {
    super(
      `Invalid cron expression '${expression}'${reason ? `: ${reason}` : ''}`,
      'INVALID_CRON_EXPRESSION',
      { expression, reason }
    );
  }
}

export class WorkflowVersionMismatchError extends DomainError {
  constructor(workflowId: string, expectedVersion: string, actualVersion: string) {
    super(
      `Version mismatch for workflow ${workflowId}: expected ${expectedVersion}, got ${actualVersion}`,
      'VERSION_MISMATCH',
      { workflowId, expectedVersion, actualVersion }
    );
  }
}

export class StepNotFoundError extends DomainError {
  constructor(stepName: string, executionId: string) {
    super(
      `Step '${stepName}' not found in execution ${executionId}`,
      'STEP_NOT_FOUND',
      { stepName, executionId }
    );
  }
}
