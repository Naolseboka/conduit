import { Execution, ExecutionStatusValue, TriggerType } from '@conduit/domain';
import { PaginatedResult, PaginationParams } from '@conduit/shared';

export interface ExecutionFilter {
  workflowId?: string;
  organizationId?: string;
  status?: ExecutionStatusValue;
  triggeredBy?: TriggerType;
  from?: Date;
  to?: Date;
}

export interface IExecutionRepository {
  findById(id: string): Promise<Execution | null>;
  findByWorkflow(workflowId: string, params?: PaginationParams): Promise<PaginatedResult<Execution>>;
  findByOrganization(organizationId: string, params?: PaginationParams, filter?: ExecutionFilter): Promise<PaginatedResult<Execution>>;
  findActive(organizationId: string): Promise<Execution[]>;
  findByParent(parentExecutionId: string): Promise<Execution[]>;
  save(execution: Execution): Promise<Execution>;
  update(execution: Execution): Promise<Execution>;
  updateStatus(id: string, status: ExecutionStatusValue): Promise<void>;
  countByStatus(workflowId: string, from: Date, to: Date): Promise<Record<ExecutionStatusValue, number>>;
  findCompletedInRange(organizationId: string, from: Date, to: Date): Promise<Execution[]>;
}
