export type WorkflowStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'DEPRECATED';
export type RunStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
export type Priority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';

export interface Workflow {
  id: string;
  name: string;
  slug: string;
  version: number;
  status: WorkflowStatus;
  organizationId: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  _count?: { runs: number };
}

export interface WorkflowRun {
  id: string;
  workflowId: string;
  status: RunStatus;
  startedAt: string | null;
  completedAt: string | null;
  failedAt: string | null;
  triggeredBy: string;
  retryCount: number;
  priority: Priority;
  createdAt: string;
  workflow?: { name: string; slug: string };
}

export interface Schedule {
  id: string;
  workflowId: string;
  cronExpression: string;
  timezone: string;
  isActive: boolean;
  nextRunAt: string | null;
  lastRunAt: string | null;
  workflow?: { name: string; slug: string };
}

export interface MetricBucket {
  timestamp: number;
  label: string;
  total: number;
  completed: number;
  failed: number;
  cancelled: number;
  avgDurationMs: number | null;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}
