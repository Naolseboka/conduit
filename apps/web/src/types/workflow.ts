export type WorkflowStatus = 'draft' | 'active' | 'archived';

export interface Workflow {
  id: string;
  name: string;
  organizationId: string;
  description?: string;
  status: WorkflowStatus;
  currentVersionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowVersion {
  id: string;
  workflowId: string;
  version: string;
  stepDefinitions: StepDefinition[];
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  createdAt: string;
}

export interface StepDefinition {
  name: string;
  type: string;
  config: Record<string, unknown>;
  dependencies: string[];
  retryPolicy?: {
    maxAttempts: number;
    initialDelayMs: number;
    maxDelayMs: number;
    backoffMultiplier: number;
  };
  timeoutMs?: number;
}

export interface PaginatedWorkflows {
  data: Workflow[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}
