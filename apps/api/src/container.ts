import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { PrismaWorkflowRepository } from './repositories/PrismaWorkflowRepository';
import { PrismaExecutionRepository } from './repositories/PrismaExecutionRepository';
import { PrismaJobRepository } from './repositories/PrismaJobRepository';
import { PrismaAuditRepository } from './repositories/PrismaAuditRepository';
import { QueueManager } from '@conduit/queue';
import { AnalyticsEngine } from '@conduit/analytics';
import { ReportBuilder } from '@conduit/reporting';
import { NotificationService } from '@conduit/notifications';
import { AuditLogger } from '@conduit/audit';
import { SearchIndex } from '@conduit/search';
import { PermissionEngine } from '@conduit/permissions';
import prisma from './db/prisma';

export interface Container {
  prisma: PrismaClient;
  redis: Redis;
  workflowRepo: PrismaWorkflowRepository;
  executionRepo: PrismaExecutionRepository;
  jobRepo: PrismaJobRepository;
  auditRepo: PrismaAuditRepository;
  queueManager: QueueManager;
  analyticsEngine: AnalyticsEngine;
  reportBuilder: ReportBuilder;
  notificationService: NotificationService;
  auditLogger: AuditLogger;
  searchIndex: SearchIndex;
  permissionEngine: PermissionEngine;
}

let container: Container | null = null;

export function getContainer(): Container {
  if (container) return container;

  const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
    lazyConnect: true,
  });

  const workflowRepo = new PrismaWorkflowRepository(prisma);
  const executionRepo = new PrismaExecutionRepository(prisma);
  const jobRepo = new PrismaJobRepository(prisma);
  const auditRepo = new PrismaAuditRepository(prisma);

  const queueManager = new QueueManager({
    redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  });

  const notificationService = new NotificationService({
    email: process.env.SMTP_HOST ? {
      smtpHost: process.env.SMTP_HOST,
      smtpPort: Number(process.env.SMTP_PORT ?? 587),
      from: process.env.SMTP_FROM ?? 'noreply@conduit.dev',
    } : undefined,
  });

  const auditLogger = new AuditLogger(auditRepo);

  container = {
    prisma,
    redis,
    workflowRepo,
    executionRepo,
    jobRepo,
    auditRepo,
    queueManager,
    analyticsEngine: new AnalyticsEngine(),
    reportBuilder: new ReportBuilder(),
    notificationService,
    auditLogger,
    searchIndex: new SearchIndex(),
    permissionEngine: new PermissionEngine(),
  };

  return container;
}
