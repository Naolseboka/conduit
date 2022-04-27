import { PrismaClient } from '@prisma/client';
import { Workflow } from '@conduit/domain';
import { IWorkflowRepository, WorkflowFilter } from '@conduit/repositories';
import { PaginationParams, PaginatedResult, normalizePagination, paginatedResult, NotFoundError, generateId } from '@conduit/shared';

type WorkflowRow = {
  id: string;
  name: string;
  organizationId: string;
  description?: string | null;
  status: string;
  currentVersionId?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export class PrismaWorkflowRepository implements IWorkflowRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Workflow | null> {
    const row = await this.prisma.workflow.findUnique({ where: { id } });
    if (!row) return null;
    return this.toDomain(row);
  }

  async findByOrganization(
    organizationId: string,
    params: PaginationParams = {},
    filter: WorkflowFilter = {}
  ): Promise<PaginatedResult<Workflow>> {
    const { page, limit, offset } = normalizePagination(params);

    const where = {
      organizationId,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.nameContains ? { name: { contains: filter.nameContains, mode: 'insensitive' as const } } : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.workflow.findMany({ where, skip: offset, take: limit, orderBy: { updatedAt: 'desc' } }),
      this.prisma.workflow.count({ where }),
    ]);

    return paginatedResult(rows.map((r: WorkflowRow) => this.toDomain(r)), page, limit, total);
  }

  async findAll(filters: {
    organizationId: string;
    status?: string;
    tags?: string[];
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<Record<string, unknown>>> {
    const { page, limit, offset } = normalizePagination(filters);
    const where = {
      organizationId: filters.organizationId,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.tags?.length ? { tags: { hasSome: filters.tags } } : {}),
      ...(filters.search ? { name: { contains: filters.search, mode: 'insensitive' as const } } : {}),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.workflow.findMany({ where, skip: offset, take: limit, orderBy: { updatedAt: 'desc' } }),
      this.prisma.workflow.count({ where }),
    ]);

    return paginatedResult(rows, page, limit, total);
  }

  async create(data: {
    name: string;
    slug: string;
    definition: Record<string, unknown>;
    tags?: string[];
    organizationId: string;
    createdById: string;
  }): Promise<Record<string, unknown>> {
    return this.prisma.workflow.create({
      data: {
        id: generateId('wf'),
        name: data.name,
        slug: data.slug,
        definition: data.definition,
        tags: data.tags ?? [],
        organizationId: data.organizationId,
        createdById: data.createdById,
        status: 'DRAFT',
      },
    });
  }

  async updateById(
    id: string,
    data: Partial<{
      name: string;
      definition: Record<string, unknown>;
      tags: string[];
      status: string;
    }>,
  ): Promise<Record<string, unknown>> {
    const existing = await this.prisma.workflow.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Workflow', id);
    return this.prisma.workflow.update({ where: { id }, data });
  }

  async findBySlug(organizationId: string, name: string): Promise<Workflow | null> {
    const row = await this.prisma.workflow.findFirst({ where: { organizationId, name } });
    if (!row) return null;
    return this.toDomain(row);
  }

  async save(workflow: Workflow): Promise<Workflow> {
    const data = workflow.toJSON();
    const row = await this.prisma.workflow.create({
      data: {
        id: data.id,
        name: data.name,
        slug: data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        definition: {},
        organizationId: data.organizationId,
        createdById: 'system',
        status: this.toPrismaStatus(data.status),
      },
    });
    return this.toDomain(row);
  }

  async update(workflow: Workflow): Promise<Workflow> {
    const data = workflow.toJSON();
    const row = await this.prisma.workflow.update({
      where: { id: data.id },
      data: {
        name: data.name,
        status: this.toPrismaStatus(data.status),
        updatedAt: data.updatedAt,
      },
    });
    return this.toDomain(row);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.workflow.delete({ where: { id } });
  }

  async count(filter: WorkflowFilter = {}): Promise<number> {
    return this.prisma.workflow.count({
      where: {
        ...(filter.organizationId ? { organizationId: filter.organizationId } : {}),
        ...(filter.status ? { status: filter.status } : {}),
      },
    });
  }

  async existsById(id: string): Promise<boolean> {
    const count = await this.prisma.workflow.count({ where: { id } });
    return count > 0;
  }

  private toPrismaStatus(status: 'draft' | 'active' | 'archived'): string {
    switch (status) {
      case 'active': return 'ACTIVE';
      case 'archived': return 'ARCHIVED';
      default: return 'DRAFT';
    }
  }

  private toDomain(row: WorkflowRow): Workflow {
    return new Workflow({
      id: row.id,
      name: row.name,
      organizationId: row.organizationId,
      status: this.fromPrismaStatus(row.status),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }

  private fromPrismaStatus(status: string): 'draft' | 'active' | 'archived' {
    switch (status.toUpperCase()) {
      case 'ACTIVE': return 'active';
      case 'ARCHIVED': return 'archived';
      default: return 'draft';
    }
  }
}
