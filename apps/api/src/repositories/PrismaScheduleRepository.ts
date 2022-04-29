import { PrismaClient } from '@prisma/client';
import { NotFoundError } from '@conduit/shared';
import { buildPaginatedResult, parsePaginationParams } from '@conduit/shared';

export class PrismaScheduleRepository {
  constructor(private readonly _prisma: PrismaClient) {}

  async findById(id: string) {
    const schedule = await this._prisma.schedule.findUnique({
      where: { id },
      include: { workflow: { select: { name: true, slug: true } } },
    });
    if (!schedule) throw new NotFoundError('Schedule', id);
    return schedule;
  }

  async findAll(organizationId: string, page = 1, limit = 20) {
    const { skip, take } = parsePaginationParams({ page, limit });

    const [schedules, total] = await Promise.all([
      this._prisma.schedule.findMany({
        where: { organizationId },
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: { workflow: { select: { name: true, slug: true } } },
      }),
      this._prisma.schedule.count({ where: { organizationId } }),
    ]);

    return buildPaginatedResult(schedules, total, page, take);
  }

  async create(data: {
    workflowId: string;
    cronExpression: string;
    timezone: string;
    isActive: boolean;
    organizationId: string;
    nextRunAt?: Date;
  }) {
    return this._prisma.schedule.create({ data });
  }

  async update(id: string, data: {
    cronExpression?: string;
    timezone?: string;
    isActive?: boolean;
    nextRunAt?: Date;
  }) {
    await this.findById(id);
    return this._prisma.schedule.update({ where: { id }, data });
  }

  async delete(id: string): Promise<void> {
    await this.findById(id);
    await this._prisma.schedule.delete({ where: { id } });
  }

  async findDue(before: Date) {
    return this._prisma.schedule.findMany({
      where: { isActive: true, nextRunAt: { lte: before } },
      include: { workflow: { select: { id: true, name: true, slug: true } } },
    });
  }
}
