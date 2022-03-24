export type WorkflowStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'DEPRECATED';

export type RunStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type StepStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'SKIPPED'
  | 'RETRYING';

export type WorkerStatus = 'ACTIVE' | 'IDLE' | 'DRAINING' | 'OFFLINE';

export type ScheduleStatus = 'ACTIVE' | 'PAUSED' | 'DISABLED';

export type TriggerType = 'MANUAL' | 'SCHEDULE' | 'API' | 'EVENT' | 'RETRY';

export type Priority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';

export const PRIORITY_VALUES: Record<Priority, number> = {
  LOW: 1,
  NORMAL: 5,
  HIGH: 8,
  CRITICAL: 10,
};

export interface StepDefinition {
  id: string;
  name: string;
  type: string;
  config: Record<string, unknown>;
  retryPolicy?: StepRetryPolicyConfig;
  timeout?: number;
  timeoutMs?: number;
  dependsOn?: string[];
}

export interface WorkflowDefinition {
  version: number;
  steps: StepDefinition[];
  defaultRetryPolicy?: StepRetryPolicyConfig;
  timeout?: number;
  concurrencyLimit?: number;
  tags?: string[];
}

export interface StepRetryPolicyConfig {
  maxAttempts: number;
  backoffType: 'fixed' | 'exponential' | 'linear';
  initialDelayMs: number;
  maxDelayMs?: number;
  retryOn?: string[];
}

export interface RunContext {
  organizationId: string;
  triggeredBy: TriggerType;
  userId?: string;
  scheduleId?: string;
  parentRunId?: string;
  input?: Record<string, unknown>;
  priority?: Priority;
}
