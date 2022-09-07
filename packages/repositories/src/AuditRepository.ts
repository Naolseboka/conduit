import { PaginatedResult, PaginationParams } from '@conduit/shared';

export interface AuditLogEntry {
  id: string;
  orgId: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  payload: Record<string, unknown>;
  createdAt: Date;
}

export interface AuditFilter {
  orgId?: string;
  actorId?: string;
  action?: string;
  resourceType?: string;
  resourceId?: string;
  from?: Date;
  to?: Date;
}

export interface IAuditRepository {
  log(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<AuditLogEntry>;
  bulkLog(entries: Omit<AuditLogEntry, 'id' | 'createdAt'>[]): Promise<AuditLogEntry[]>;
  find(filter: AuditFilter, params?: PaginationParams): Promise<PaginatedResult<AuditLogEntry>>;
  findByResource(resourceType: string, resourceId: string): Promise<AuditLogEntry[]>;
  deleteOlderThan(date: Date): Promise<number>;
}
