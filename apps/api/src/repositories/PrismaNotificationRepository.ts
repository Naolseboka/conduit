import { PrismaClient } from '@prisma/client';
import { buildPaginatedResult, parsePaginationParams } from '@conduit/shared';

export class PrismaNotificationRepository {
  constructor(private readonly _prisma: PrismaClient) {}

  async findAll(organizationId: string, options: {
    recipientId?: string;
    status?: string;
    type?: string;
    page?: number;
    limit?: number;
  } = {}) {
    const { skip, take, page } = parsePaginationParams(options, { limit: 20, maxLimit: 100 });

    const where: Record<string, unknown> = { organizationId };

    if (options.recipientId) where['recipientId'] = options.recipientId;
    if (options.status) where['status'] = options.status;
    if (options.type) where['type'] = options.type;

    const [notifications, total] = await Promise.all([
      this._prisma.notification.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      this._prisma.notification.count({ where }),
    ]);

    return buildPaginatedResult(notifications, total, page, take);
  }

  async create(data: {
    type: string;
    recipientId: string;
    runId?: string;
    workflowId?: string;
    status: string;
    channel: string;
    payload: Record<string, unknown>;
    organizationId: string;
  }) {
    return this._prisma.notification.create({ data });
  }

  async markSent(id: string) {
    return this._prisma.notification.update({
      where: { id },
      data: { status: 'SENT', sentAt: new Date() },
    });
  }

  async markFailed(id: string, error: string) {
    return this._prisma.notification.update({
      where: { id },
      data: { status: 'FAILED', payload: { error } as any },
    });
  }
}
