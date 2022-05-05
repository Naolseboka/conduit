import { PrismaClient } from '@prisma/client';
import { Execution, ExecutionStatusValue, TriggerType } from '@conduit/domain';
import { IExecutionRepository, ExecutionFilter } from '@conduit/repositories';
import { PaginationParams, PaginatedResult, normalizePagination, paginatedResult } from '@conduit/shared';

type ExecutionRow = Parameters<PrismaExecutionRepository['toDomain']>[0];

export class PrismaExecutionRepository implements IExecutionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Execution | null> {
    const row = await this.prisma.execution.findUnique({ where: { id } });
    if (!row) return null;
    return this.toDomain(row);
  }

  async findByWorkflow(workflowId: string, params: PaginationParams = {}): Promise<PaginatedResult<Execution>> {
    const { page, limit, offset } = normalizePagination(params);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.execution.findMany({
        where: { workflowId },
        skip: offset,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.execution.count({ where: { workflowId } }),
    ]);
    return paginatedResult(rows.map((r: ExecutionRow) => this.toDomain(r)), page, limit, total);
  }

  /**
   * BUG-11: Fetches all jobs eagerly without pagination using include: { jobs: true }.
   * For organizations with thousands of executions, each with many jobs, this causes
   * significant memory pressure and slow response times.
   */
  async findByOrganization(
    organizationId: string,
    params: PaginationParams = {},
    filter: ExecutionFilter = {}
  ): Promise<PaginatedResult<Execution>> {
    const { page, limit, offset } = normalizePagination(params);

    const where = {
      organizationId,
      ...(filter.workflowId ? { workflowId: filter.workflowId } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.triggeredBy ? { triggeredBy: filter.triggeredBy } : {}),
      ...(filter.from || filter.to ? {
        createdAt: {
          ...(filter.from ? { gte: filter.from } : {}),
          ...(filter.to ? { lte: filter.to } : {}),
        },
      } : {}),
    };

    // BUG-11: include: { jobs: true } fetches all jobs for all returned executions at once
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.execution.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { jobs: true }, // BUG-11: no pagination on jobs, can return thousands of rows
      }),
      this.prisma.execution.count({ where }),
    ]);

    return paginatedResult(rows.map((r: ExecutionRow) => this.toDomain(r)), page, limit, total);
  }

  async findActive(organizationId: string): Promise<Execution[]> {
    const rows = await this.prisma.execution.findMany({
      where: {
        organizationId,
        status: { in: ['pending', 'running'] },
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r: ExecutionRow) => this.toDomain(r));
  }

  async findByParent(parentExecutionId: string): Promise<Execution[]> {
    const rows = await this.prisma.execution.findMany({ where: { parentExecutionId } });
    return rows.map((r: ExecutionRow) => this.toDomain(r));
  }

  async save(execution: Execution): Promise<Execution> {
    const data = execution.toJSON();
    const row = await this.prisma.execution.create({
      data: {
        id: data.id,
        workflowId: data.workflowId,
        versionId: data.versionId,
        organizationId: data.organizationId,
        status: data.status,
        triggeredBy: data.triggeredBy,
        input: data.input,
        output: data.output ?? {},
        retryCount: data.retryCount,
        parentExecutionId: data.parentExecutionId ?? null,
      },
    });
    return this.toDomain(row);
  }

  async update(execution: Execution): Promise<Execution> {
    const data = execution.toJSON();
    const row = await this.prisma.execution.update({
      where: { id: data.id },
      data: {
        status: data.status,
        output: data.output ?? {},
        startedAt: data.startedAt ?? null,
        completedAt: data.completedAt ?? null,
        durationMs: data.durationMs ?? null,
        retryCount: data.retryCount,
      },
    });
    return this.toDomain(row);
  }

  async updateStatus(id: string, status: ExecutionStatusValue): Promise<void> {
    await this.prisma.execution.update({ where: { id }, data: { status } });
  }

  async countByStatus(workflowId: string, from: Date, to: Date): Promise<Record<ExecutionStatusValue, number>> {
    const rows = await this.prisma.execution.groupBy({
      by: ['status'],
      where: { workflowId, createdAt: { gte: from, lte: to } },
      _count: true,
    });

    const result: Record<string, number> = {
      pending: 0, running: 0, completed: 0, failed: 0, cancelled: 0,
    };
    for (const row of rows) {
      result[row.status] = row._count;
    }
    return result as Record<ExecutionStatusValue, number>;
  }

  async findCompletedInRange(organizationId: string, from: Date, to: Date): Promise<Execution[]> {
    const rows = await this.prisma.execution.findMany({
      where: {
        organizationId,
        status: { in: ['completed', 'failed'] },
        completedAt: { gte: from, lte: to },
      },
      orderBy: { completedAt: 'asc' },
    });
    return rows.map((r: ExecutionRow) => this.toDomain(r));
  }

  private toDomain(row: {
    id: string;
    workflowId: string;
    versionId: string;
    organizationId: string;
    status: string;
    triggeredBy: string;
    input: unknown;
    output: unknown;
    startedAt: Date | null;
    completedAt: Date | null;
    durationMs: number | null;
    retryCount: number;
    parentExecutionId: string | null;
    createdAt: Date;
  }): Execution {
    return new Execution({
      id: row.id,
      workflowId: row.workflowId,
      versionId: row.versionId,
      organizationId: row.organizationId,
      status: row.status as ExecutionStatusValue,
      triggeredBy: row.triggeredBy as TriggerType,
      input: (row.input ?? {}) as Record<string, unknown>,
      output: row.output ? (row.output as Record<string, unknown>) : undefined,
      startedAt: row.startedAt ?? undefined,
      completedAt: row.completedAt ?? undefined,
      durationMs: row.durationMs ?? undefined,
      retryCount: row.retryCount,
      parentExecutionId: row.parentExecutionId ?? undefined,
      createdAt: row.createdAt,
    });
  }
}
