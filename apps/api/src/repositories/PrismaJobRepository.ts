import { PrismaClient } from '@prisma/client';
import { Job, JobStatusValue } from '@conduit/domain';
import { IJobRepository } from '@conduit/repositories';

type JobRow = Parameters<PrismaJobRepository['toDomain']>[0];

export class PrismaJobRepository implements IJobRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<Job | null> {
    const row = await this.prisma.job.findUnique({ where: { id } });
    if (!row) return null;
    return this.toDomain(row);
  }

  async findByExecution(executionId: string): Promise<Job[]> {
    const rows = await this.prisma.job.findMany({
      where: { executionId },
      orderBy: { queuedAt: 'asc' },
    });
    return rows.map((r: JobRow) => this.toDomain(r));
  }

  async findByStep(executionId: string, stepName: string): Promise<Job | null> {
    const row = await this.prisma.job.findFirst({
      where: { executionId, stepName },
      orderBy: { attemptNumber: 'desc' },
    });
    return row ? this.toDomain(row) : null;
  }

  async findPendingByPool(workerPoolId: string, limit: number = 50): Promise<Job[]> {
    const rows = await this.prisma.job.findMany({
      where: { workerPoolId, status: { in: ['pending', 'queued'] } },
      take: limit,
      orderBy: { queuedAt: 'asc' },
    });
    return rows.map((r: JobRow) => this.toDomain(r));
  }

  async save(job: Job): Promise<Job> {
    const data = job.toJSON();
    const row = await this.prisma.job.create({
      data: {
        id: data.id,
        executionId: data.executionId,
        stepName: data.stepName,
        status: data.status,
        workerPoolId: data.workerPoolId ?? null,
        attemptNumber: data.attemptNumber,
        maxAttempts: data.maxAttempts,
        input: data.input,
        output: data.output ?? {},
        queuedAt: data.queuedAt ?? null,
        startedAt: data.startedAt ?? null,
        completedAt: data.completedAt ?? null,
        errorMessage: data.errorMessage ?? null,
        errorStack: data.errorStack ?? null,
      },
    });
    return this.toDomain(row);
  }

  async update(job: Job): Promise<Job> {
    const data = job.toJSON();
    const row = await this.prisma.job.update({
      where: { id: data.id },
      data: {
        status: data.status,
        attemptNumber: data.attemptNumber,
        output: data.output ?? {},
        queuedAt: data.queuedAt ?? null,
        startedAt: data.startedAt ?? null,
        completedAt: data.completedAt ?? null,
        errorMessage: data.errorMessage ?? null,
        errorStack: data.errorStack ?? null,
      },
    });
    return this.toDomain(row);
  }

  async updateStatus(id: string, status: JobStatusValue): Promise<void> {
    await this.prisma.job.update({ where: { id }, data: { status } });
  }

  async bulkInsert(jobs: Job[]): Promise<Job[]> {
    const data = jobs.map(j => j.toJSON());
    await this.prisma.job.createMany({
      data: data.map(d => ({
        id: d.id,
        executionId: d.executionId,
        stepName: d.stepName,
        status: d.status,
        workerPoolId: d.workerPoolId ?? null,
        attemptNumber: d.attemptNumber,
        maxAttempts: d.maxAttempts,
        input: d.input,
      })),
    });
    return jobs;
  }

  async countFailedByExecution(executionId: string): Promise<number> {
    return this.prisma.job.count({ where: { executionId, status: 'failed' } });
  }

  async findDeadLettered(organizationId: string, limit: number = 50): Promise<Job[]> {
    const rows = await this.prisma.job.findMany({
      where: {
        status: 'failed',
        execution: { organizationId },
      },
      take: limit,
      orderBy: { completedAt: 'desc' },
    });
    return rows.map((r: JobRow) => this.toDomain(r));
  }

  async requeueJob(id: string): Promise<void> {
    await this.prisma.job.update({
      where: { id },
      data: { status: 'queued', queuedAt: new Date() },
    });
  }

  private toDomain(row: {
    id: string;
    executionId: string;
    stepName: string;
    status: string;
    workerPoolId: string | null;
    attemptNumber: number;
    maxAttempts: number;
    input: unknown;
    output: unknown;
    queuedAt: Date | null;
    startedAt: Date | null;
    completedAt: Date | null;
    errorMessage: string | null;
    errorStack: string | null;
  }): Job {
    return new Job({
      id: row.id,
      executionId: row.executionId,
      stepName: row.stepName,
      status: row.status as JobStatusValue,
      workerPoolId: row.workerPoolId ?? undefined,
      attemptNumber: row.attemptNumber,
      maxAttempts: row.maxAttempts,
      input: (row.input ?? {}) as Record<string, unknown>,
      output: row.output ? (row.output as Record<string, unknown>) : undefined,
      queuedAt: row.queuedAt ?? undefined,
      startedAt: row.startedAt ?? undefined,
      completedAt: row.completedAt ?? undefined,
      errorMessage: row.errorMessage ?? undefined,
      errorStack: row.errorStack ?? undefined,
    });
  }
}
