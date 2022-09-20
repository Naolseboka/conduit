export type ExecutionStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
export type TriggerType = 'schedule' | 'api' | 'webhook' | 'manual';

export interface Execution {
  id: string;
  workflowId: string;
  versionId: string;
  status: ExecutionStatus;
  triggeredBy: TriggerType;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
  retryCount: number;
  parentExecutionId?: string;
  organizationId: string;
  createdAt: string;
}

export interface ExecutionJob {
  id: string;
  executionId: string;
  stepName: string;
  status: 'pending' | 'queued' | 'running' | 'completed' | 'failed' | 'skipped';
  workerPoolId?: string;
  attemptNumber: number;
  maxAttempts: number;
  queuedAt?: string;
  startedAt?: string;
  completedAt?: string;
  errorMessage?: string;
}

export interface Schedule {
  id: string;
  workflowId: string;
  name: string;
  cronExpression: string;
  timezone: string;
  isActive: boolean;
  nextRunAt?: string;
  lastRunAt?: string;
  lastRunStatus?: 'success' | 'failed' | 'skipped';
  createdAt: string;
  updatedAt: string;
}
