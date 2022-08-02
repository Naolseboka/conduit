import { PrismaClient } from '@prisma/client';
import { IAuditRepository, AuditLogEntry, AuditFilter } from '@conduit/repositories';
import { PaginationParams, PaginatedResult, normalizePagination, paginatedResult, generateId } from '@conduit/shared';

type AuditRow = Parameters<PrismaAuditRepository['toDomain']>[0];

export class PrismaAuditRepository implements IAuditRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async log(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<AuditLogEntry> {
    const row = await this.prisma.auditLog.create({
      data: {
        orgId: entry.orgId,
        actorId: entry.actorId,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        payload: entry.payload,
      },
    });
    return this.toDomain(row);
  }

  async bulkLog(entries: Omit<AuditLogEntry, 'id' | 'createdAt'>[]): Promise<AuditLogEntry[]> {
    const now = new Date();
    const rows = entries.map(e => ({
      orgId: e.orgId,
      actorId: e.actorId,
      action: e.action,
      resourceType: e.resourceType,
      resourceId: e.resourceId,
      payload: e.payload,
      createdAt: now,
    }));

    await this.prisma.auditLog.createMany({ data: rows });

    return entries.map(e => ({
      ...e,
      id: generateId('audit'),
      createdAt: now,
    }));
  }

  async find(filter: AuditFilter, params: PaginationParams = {}): Promise<PaginatedResult<AuditLogEntry>> {
    const { page, limit, offset } = normalizePagination(params);

    const where = {
      ...(filter.orgId ? { orgId: filter.orgId } : {}),
      ...(filter.actorId ? { actorId: filter.actorId } : {}),
      ...(filter.action ? { action: filter.action } : {}),
      ...(filter.resourceType ? { resourceType: filter.resourceType } : {}),
      ...(filter.resourceId ? { resourceId: filter.resourceId } : {}),
      ...(filter.from || filter.to ? {
        createdAt: {
          ...(filter.from ? { gte: filter.from } : {}),
          ...(filter.to ? { lte: filter.to } : {}),
        },
      } : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return paginatedResult(rows.map((r: AuditRow) => this.toDomain(r)), page, limit, total);
  }

  async findAll(
    organizationId: string,
    filters: {
      eventType?: string;
      userId?: string;
      resourceType?: string;
      fromDate?: Date;
      toDate?: Date;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<PaginatedResult<AuditLogEntry>> {
    return this.find(
      {
        orgId: organizationId,
        actorId: filters.userId,
        action: filters.eventType,
        resourceType: filters.resourceType,
        from: filters.fromDate,
        to: filters.toDate,
      },
      { page: filters.page, limit: filters.limit },
    );
  }

  async findByResource(resourceType: string, resourceId: string): Promise<AuditLogEntry[]> {
    const rows = await this.prisma.auditLog.findMany({
      where: { resourceType, resourceId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r: AuditRow) => this.toDomain(r));
  }

  async deleteOlderThan(date: Date): Promise<number> {
    const result = await this.prisma.auditLog.deleteMany({
      where: { createdAt: { lt: date } },
    });
    return result.count;
  }

  private toDomain(row: {
    id: string;
    orgId: string;
    actorId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    payload: unknown;
    createdAt: Date;
  }): AuditLogEntry {
    return {
      id: row.id,
      orgId: row.orgId,
      actorId: row.actorId,
      action: row.action,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      payload: (row.payload ?? {}) as Record<string, unknown>,
      createdAt: row.createdAt,
    };
  }
}
