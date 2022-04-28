import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import { NotFoundError } from '@conduit/shared';
import { buildPaginatedResult, parsePaginationParams } from '@conduit/shared';

const CACHE_TTL = 300;
const RUN_CACHE_KEY = (id: string) => `conduit:cache:run:${id}`;

export interface RunFilters {
  organizationId: string;
  workflowId?: string;
  status?: string;
  triggeredBy?: string;
  fromDate?: Date;
  toDate?: Date;
  page?: number;
  limit?: number;
}

export class PrismaRunRepository {
  constructor(
    private readonly _prisma: PrismaClient,
    private readonly _redis: Redis,
  ) {}

  async findById(id: string) {
    const cached = await this._redis.get(RUN_CACHE_KEY(id));
    if (cached) {
      return JSON.parse(cached);
    }

    const run = await this._prisma.workflowRun.findUnique({
      where: { id },
      include: {
        stepRuns: { orderBy: { createdAt: 'asc' } },
        workflow: { select: { name: true, slug: true } },
      },
    });

    if (!run) throw new NotFoundError('WorkflowRun', id);

    await this._redis.setex(RUN_CACHE_KEY(id), CACHE_TTL, JSON.stringify(run));
    return run;
  }

  async findAll(filters: RunFilters) {
    const { skip, take, page } = parsePaginationParams(filters, { limit: 20, maxLimit: 100 });

    const where: Record<string, unknown> = {
      organizationId: filters.organizationId,
    };

    if (filters.workflowId) where['workflowId'] = filters.workflowId;
    if (filters.status) where['status'] = filters.status;
    if (filters.triggeredBy) where['triggeredBy'] = filters.triggeredBy;
    if (filters.fromDate || filters.toDate) {
      where['startedAt'] = {
        ...(filters.fromDate ? { gte: filters.fromDate } : {}),
        ...(filters.toDate ? { lte: filters.toDate } : {}),
      };
    }

    const [runs, total] = await Promise.all([
      this._prisma.workflowRun.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          workflow: { select: { name: true, slug: true } },
          _count: { select: { stepRuns: true } },
        },
      }),
      this._prisma.workflowRun.count({ where }),
    ]);

    return buildPaginatedResult(runs, total, page, take);
  }

  /**
   * BUG (TASK-020): findRunHistory queries by organizationId only.
   * A user in org A could potentially see runs from workflows they don't have
   * access to if those workflows belong to the same org but a different sub-team.
   * Should additionally filter by workflows accessible to the requesting user.
   *
   * Fix: join with workflow table and apply user/role-based access filtering.
   */
  async findRunHistory(organizationId: string, limit = 100) {
    // BUG: not scoped to requesting user's accessible workflows
    return this._prisma.workflowRun.findMany({
      where: { organizationId }, // should also filter by user's accessible workflows
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        workflow: { select: { name: true, slug: true, status: true } },
      },
    });
  }

  async updateStatus(id: string, status: string, timestamps: {
    startedAt?: Date;
    completedAt?: Date;
    failedAt?: Date;
  } = {}) {
    const run = await this._prisma.workflowRun.update({
      where: { id },
      data: {
        status,
        ...timestamps,
        updatedAt: new Date(),
      },
    });

    // Invalidate cache on run status change
    if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(status)) {
      await this._redis.del(RUN_CACHE_KEY(id));
    }

    return run;
  }

  /**
   * BUG (TASK-005): Cache key is cleared on run completion/failure but NOT when
   * an individual step within the run completes. The run's stepRuns array
   * (included in the cached value) will be stale until the run itself terminates.
   *
   * Fix: also call _redis.del(RUN_CACHE_KEY(runId)) from updateStepStatus.
   */
  async updateStepStatus(stepRunId: string, status: string, data: Record<string, unknown> = {}) {
    const stepRun = await this._prisma.stepRun.update({
      where: { id: stepRunId },
      data: { status, ...data, updatedAt: new Date() },
    });

    // BUG: cache NOT cleared here — stale stepRuns in parent run cache
    // The parent run's cached stepRuns will be outdated

    return stepRun;
  }

  async create(data: {
    workflowId: string;
    status: string;
    triggeredBy: string;
    priority: string;
    organizationId: string;
    input: Record<string, unknown>;
    parentRunId?: string;
  }) {
    return this._prisma.workflowRun.create({ data });
  }

  async cancel(id: string): Promise<void> {
    await this._prisma.workflowRun.update({
      where: { id },
      data: { status: 'CANCELLED', updatedAt: new Date() },
    });
    await this._redis.del(RUN_CACHE_KEY(id));
  }

  async getActiveRunCount(organizationId: string): Promise<number> {
    return this._prisma.workflowRun.count({
      where: { organizationId, status: { in: ['PENDING', 'RUNNING'] } },
    });
  }
}
