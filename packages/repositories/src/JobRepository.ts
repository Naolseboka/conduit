import { Job, JobStatusValue } from '@conduit/domain';

export interface IJobRepository {
  findById(id: string): Promise<Job | null>;
  findByExecution(executionId: string): Promise<Job[]>;
  findByStep(executionId: string, stepName: string): Promise<Job | null>;
  findPendingByPool(workerPoolId: string, limit?: number): Promise<Job[]>;
  save(job: Job): Promise<Job>;
  update(job: Job): Promise<Job>;
  updateStatus(id: string, status: JobStatusValue): Promise<void>;
  bulkInsert(jobs: Job[]): Promise<Job[]>;
  countFailedByExecution(executionId: string): Promise<number>;
  findDeadLettered(organizationId: string, limit?: number): Promise<Job[]>;
  requeueJob(id: string): Promise<void>;
}
