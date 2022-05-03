import { PrismaClient } from '@prisma/client';
import { NotFoundError } from '@conduit/shared';

export class PrismaWorkerRepository {
  constructor(private readonly _prisma: PrismaClient) {}

  async findById(id: string) {
    const worker = await this._prisma.worker.findUnique({ where: { id } });
    if (!worker) throw new NotFoundError('Worker', id);
    return worker;
  }

  async findAll(organizationId: string) {
    return this._prisma.worker.findMany({
      where: { organizationId },
      orderBy: { lastHeartbeatAt: 'desc' },
    });
  }

  async register(data: {
    name: string;
    hostname: string;
    status: string;
    capabilities: Record<string, unknown>;
    organizationId: string;
  }) {
    return this._prisma.worker.create({ data });
  }

  async heartbeat(id: string) {
    return this._prisma.worker.update({
      where: { id },
      data: { lastHeartbeatAt: new Date(), status: 'ACTIVE' },
    });
  }

  async deregister(id: string): Promise<void> {
    await this._prisma.worker.update({
      where: { id },
      data: { status: 'OFFLINE' },
    });
  }

  async findStale(staleCutoff: Date) {
    return this._prisma.worker.findMany({
      where: {
        status: { not: 'OFFLINE' },
        lastHeartbeatAt: { lt: staleCutoff },
      },
    });
  }

  async markStaleOffline(ids: string[]): Promise<number> {
    const result = await this._prisma.worker.updateMany({
      where: { id: { in: ids } },
      data: { status: 'OFFLINE' },
    });
    return result.count;
  }

  async getCapabilities(id: string) {
    const worker = await this.findById(id);
    return worker.capabilities;
  }
}
