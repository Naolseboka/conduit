import { IAuditRepository, AuditFilter, AuditLogEntry } from '@conduit/repositories';
import { PaginationParams, PaginatedResult } from '@conduit/shared';
import { AuditAction, AuditResourceType } from './AuditEvent';

export interface AuditQueryParams {
  orgId: string;
  actorId?: string;
  action?: AuditAction;
  resourceType?: AuditResourceType;
  resourceId?: string;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
}

export class AuditQuery {
  constructor(private readonly repo: IAuditRepository) {}

  async query(params: AuditQueryParams): Promise<PaginatedResult<AuditLogEntry>> {
    const filter: AuditFilter = {
      orgId: params.orgId,
      actorId: params.actorId,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      from: params.from,
      to: params.to,
    };

    const pagination: PaginationParams = {
      page: params.page ?? 1,
      limit: params.limit ?? 50,
    };

    return this.repo.find(filter, pagination);
  }

  async getResourceHistory(
    resourceType: AuditResourceType,
    resourceId: string
  ): Promise<AuditLogEntry[]> {
    return this.repo.findByResource(resourceType, resourceId);
  }

  async getActorActivity(
    orgId: string,
    actorId: string,
    from: Date,
    to: Date
  ): Promise<PaginatedResult<AuditLogEntry>> {
    return this.repo.find({ orgId, actorId, from, to }, { limit: 100 });
  }
}
