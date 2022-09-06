import { Workflow, WorkflowStatus } from '@conduit/domain';
import { PaginatedResult, PaginationParams } from '@conduit/shared';

export interface WorkflowFilter {
  organizationId?: string;
  status?: WorkflowStatus;
  nameContains?: string;
}

export interface IWorkflowRepository {
  findById(id: string): Promise<Workflow | null>;
  findByOrganization(organizationId: string, params?: PaginationParams, filter?: WorkflowFilter): Promise<PaginatedResult<Workflow>>;
  findBySlug(organizationId: string, name: string): Promise<Workflow | null>;
  save(workflow: Workflow): Promise<Workflow>;
  update(workflow: Workflow): Promise<Workflow>;
  delete(id: string): Promise<void>;
  count(filter?: WorkflowFilter): Promise<number>;
  existsById(id: string): Promise<boolean>;
}
