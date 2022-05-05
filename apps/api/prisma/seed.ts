import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Conduit database...');

  // Organizations
  const orgPlatform = await prisma.organization.upsert({
    where: { slug: 'platform-engineering' },
    update: {},
    create: {
      id: 'org_platform',
      name: 'Platform Engineering',
      slug: 'platform-engineering',
      path: 'platform-engineering',
      isActive: true,
    },
  });

  const orgData = await prisma.organization.upsert({
    where: { slug: 'data-team' },
    update: {},
    create: {
      id: 'org_data',
      name: 'Data Team',
      slug: 'data-team',
      path: 'platform-engineering/data-team',
      parentId: orgPlatform.id,
      isActive: true,
    },
  });

  console.log('Organizations created');

  // Users
  const adminUser = await prisma.user.upsert({
    where: { email: 'naol@conduit.internal' },
    update: {},
    create: {
      id: 'user_admin',
      email: 'naol@conduit.internal',
      name: 'Naol Seboka',
      role: 'admin',
      organizationId: orgPlatform.id,
    },
  });

  const devUser = await prisma.user.upsert({
    where: { email: 'dev@conduit.internal' },
    update: {},
    create: {
      id: 'user_dev',
      email: 'dev@conduit.internal',
      name: 'Dawit Alemu',
      role: 'developer',
      organizationId: orgPlatform.id,
    },
  });

  const analystUser = await prisma.user.upsert({
    where: { email: 'analyst@conduit.internal' },
    update: {},
    create: {
      id: 'user_analyst',
      email: 'analyst@conduit.internal',
      name: 'Sara Girma',
      role: 'analyst',
      organizationId: orgData.id,
    },
  });

  const viewerUser = await prisma.user.upsert({
    where: { email: 'viewer@conduit.internal' },
    update: {},
    create: {
      id: 'user_viewer',
      email: 'viewer@conduit.internal',
      name: 'Abebe Haile',
      role: 'viewer',
      organizationId: orgData.id,
    },
  });

  const operatorUser = await prisma.user.upsert({
    where: { email: 'operator@conduit.internal' },
    update: {},
    create: {
      id: 'user_operator',
      email: 'operator@conduit.internal',
      name: 'Tigist Bekele',
      role: 'operator',
      organizationId: orgPlatform.id,
    },
  });

  console.log('Users created');

  // Workflow definitions
  const dataPipelineDefinition = {
    version: 3,
    steps: [
      {
        id: 'extract',
        name: 'Extract Data',
        type: 'http',
        config: { url: '${SOURCE_URL}', method: 'GET', timeout: 30000 },
        retryPolicy: { maxAttempts: 3, backoffType: 'exponential', initialDelayMs: 1000, maxDelayMs: 30000 },
        timeout: 60000,
      },
      {
        id: 'transform',
        name: 'Transform & Validate',
        type: 'script',
        config: { script: 'transform_data.py', runtime: 'python3' },
        dependsOn: ['extract'],
        timeout: 120000,
      },
      {
        id: 'load',
        name: 'Load to Warehouse',
        type: 'sql',
        config: { query: 'INSERT INTO staging.data SELECT * FROM temp_transform', connection: 'warehouse' },
        dependsOn: ['transform'],
        retryPolicy: { maxAttempts: 2, backoffType: 'fixed', initialDelayMs: 5000 },
      },
      {
        id: 'notify',
        name: 'Send Completion Alert',
        type: 'notification',
        config: { channel: 'slack', template: 'pipeline_complete' },
        dependsOn: ['load'],
      },
    ],
    defaultRetryPolicy: { maxAttempts: 3, backoffType: 'exponential', initialDelayMs: 2000 },
    timeout: 3600000,
    concurrencyLimit: 2,
    tags: ['etl', 'data-ingestion'],
  };

  const workflows = await Promise.all([
    prisma.workflow.upsert({
      where: { slug_organizationId: { slug: 'data-pipeline', organizationId: orgData.id } },
      update: {},
      create: {
        id: 'wf_data_pipeline',
        name: 'Daily Data Pipeline',
        slug: 'data-pipeline',
        version: 3,
        definition: dataPipelineDefinition,
        status: 'ACTIVE',
        organizationId: orgData.id,
        createdById: devUser.id,
        tags: ['etl', 'daily', 'critical'],
      },
    }),
    prisma.workflow.upsert({
      where: { slug_organizationId: { slug: 'report-generation', organizationId: orgData.id } },
      update: {},
      create: {
        id: 'wf_report_gen',
        name: 'Weekly Report Generation',
        slug: 'report-generation',
        version: 2,
        definition: {
          version: 2,
          steps: [
            { id: 'query', name: 'Run Analytics Queries', type: 'sql', config: { queries: ['daily_summary', 'weekly_trends'] }, timeout: 300000 },
            { id: 'render', name: 'Render PDF Report', type: 'script', config: { script: 'render_report.py' }, dependsOn: ['query'] },
            { id: 'distribute', name: 'Email to Stakeholders', type: 'notification', config: { template: 'weekly_report' }, dependsOn: ['render'] },
          ],
          timeout: 1800000,
          tags: ['reporting', 'weekly'],
        },
        status: 'ACTIVE',
        organizationId: orgData.id,
        createdById: analystUser.id,
        tags: ['reporting', 'weekly'],
      },
    }),
    prisma.workflow.upsert({
      where: { slug_organizationId: { slug: 'user-sync', organizationId: orgPlatform.id } },
      update: {},
      create: {
        id: 'wf_user_sync',
        name: 'User Directory Sync',
        slug: 'user-sync',
        version: 1,
        definition: {
          version: 1,
          steps: [
            { id: 'fetch_users', name: 'Fetch from IdP', type: 'http', config: { url: '${IDP_URL}/users', auth: 'bearer' } },
            { id: 'diff', name: 'Compute Diff', type: 'script', config: { script: 'compute_user_diff.js' }, dependsOn: ['fetch_users'] },
            { id: 'apply', name: 'Apply Changes', type: 'sql', config: { procedure: 'sync_users' }, dependsOn: ['diff'] },
          ],
          timeout: 600000,
        },
        status: 'ACTIVE',
        organizationId: orgPlatform.id,
        createdById: adminUser.id,
        tags: ['sync', 'identity', 'scheduled'],
      },
    }),
    prisma.workflow.upsert({
      where: { slug_organizationId: { slug: 'cleanup-job', organizationId: orgPlatform.id } },
      update: {},
      create: {
        id: 'wf_cleanup',
        name: 'Database Cleanup Job',
        slug: 'cleanup-job',
        version: 1,
        definition: {
          version: 1,
          steps: [
            { id: 'archive', name: 'Archive Old Records', type: 'sql', config: { procedure: 'archive_old_runs', cutoffDays: 90 } },
            { id: 'vacuum', name: 'Run VACUUM ANALYZE', type: 'sql', config: { query: 'VACUUM ANALYZE workflow_runs;' }, dependsOn: ['archive'] },
          ],
          timeout: 7200000,
          tags: ['maintenance', 'database'],
        },
        status: 'ACTIVE',
        organizationId: orgPlatform.id,
        createdById: operatorUser.id,
        tags: ['maintenance', 'weekly'],
      },
    }),
  ]);

  console.log('Workflows created');

  // Workers
  const now = new Date();
  const staleTime = new Date(now.getTime() - 2 * 3600000); // 2h ago

  await Promise.all([
    prisma.worker.upsert({
      where: { id: 'worker_primary' },
      update: {},
      create: {
        id: 'worker_primary',
        name: 'worker-primary-01',
        hostname: 'conduit-worker-prod-01.internal',
        status: 'ACTIVE',
        lastHeartbeatAt: new Date(now.getTime() - 15000),
        capabilities: { stepTypes: ['http', 'sql', 'script', 'notification'], maxConcurrency: 4, tags: ['production'] },
        organizationId: orgPlatform.id,
      },
    }),
    prisma.worker.upsert({
      where: { id: 'worker_secondary' },
      update: {},
      create: {
        id: 'worker_secondary',
        name: 'worker-secondary-01',
        hostname: 'conduit-worker-prod-02.internal',
        status: 'ACTIVE',
        lastHeartbeatAt: new Date(now.getTime() - 25000),
        capabilities: { stepTypes: ['http', 'sql', 'script'], maxConcurrency: 2, tags: ['production'] },
        organizationId: orgPlatform.id,
      },
    }),
    prisma.worker.upsert({
      where: { id: 'worker_stale' },
      update: {},
      create: {
        id: 'worker_stale',
        name: 'worker-dev-old',
        hostname: 'conduit-worker-dev-03.internal',
        status: 'ACTIVE', // Should be OFFLINE — stale worker not yet cleaned up
        lastHeartbeatAt: staleTime,
        capabilities: { stepTypes: ['http'], maxConcurrency: 1, tags: ['dev'] },
        organizationId: orgPlatform.id,
      },
    }),
  ]);

  console.log('Workers created');

  // Schedules
  await Promise.all([
    prisma.schedule.upsert({
      where: { id: 'sched_daily_pipeline' },
      update: {},
      create: {
        id: 'sched_daily_pipeline',
        workflowId: 'wf_data_pipeline',
        cronExpression: '0 2 * * *',
        timezone: 'UTC',
        isActive: true,
        nextRunAt: new Date(now.getTime() + 3600000),
        lastRunAt: new Date(now.getTime() - 82800000),
        organizationId: orgData.id,
      },
    }),
    prisma.schedule.upsert({
      where: { id: 'sched_weekly_report' },
      update: {},
      create: {
        id: 'sched_weekly_report',
        workflowId: 'wf_report_gen',
        cronExpression: '0 8 * * 1',
        timezone: 'UTC',
        isActive: true,
        nextRunAt: new Date(now.getTime() + 7 * 24 * 3600000),
        lastRunAt: new Date(now.getTime() - 7 * 24 * 3600000),
        organizationId: orgData.id,
      },
    }),
  ]);

  console.log('Schedules created');

  // Workflow runs with realistic timestamps
  const runTimestamps = [
    { start: new Date(now.getTime() - 24 * 3600000), duration: 342000 },
    { start: new Date(now.getTime() - 48 * 3600000), duration: 289000 },
    { start: new Date(now.getTime() - 72 * 3600000), duration: 401000 },
    { start: new Date(now.getTime() - 96 * 3600000), duration: 315000 },
    { start: new Date(now.getTime() - 120 * 3600000), duration: 467000 },
    { start: new Date(now.getTime() - 144 * 3600000), duration: 298000 },
    { start: new Date(now.getTime() - 168 * 3600000), duration: 523000 },
    { start: new Date(now.getTime() - 192 * 3600000), duration: null }, // failed run
  ];

  for (let i = 0; i < runTimestamps.length; i++) {
    const ts = runTimestamps[i]!;
    const isFailed = ts.duration === null;
    const runId = `run_seed_${i + 1}`;

    await prisma.workflowRun.upsert({
      where: { id: runId },
      update: {},
      create: {
        id: runId,
        workflowId: 'wf_data_pipeline',
        status: isFailed ? 'FAILED' : 'COMPLETED',
        startedAt: ts.start,
        completedAt: isFailed ? null : new Date(ts.start.getTime() + ts.duration!),
        failedAt: isFailed ? new Date(ts.start.getTime() + 120000) : null,
        triggeredBy: 'SCHEDULE',
        retryCount: isFailed ? 1 : 0,
        organizationId: orgData.id,
        priority: 'NORMAL',
        input: { date: ts.start.toISOString().slice(0, 10) },
      },
    });
  }

  console.log('Workflow runs created');

  // Audit logs
  const auditEntries = [
    { type: 'WORKFLOW_CREATED', resType: 'workflow', resId: 'wf_data_pipeline', userId: devUser.id, orgId: orgData.id, meta: { name: 'Daily Data Pipeline' } },
    { type: 'WORKFLOW_ACTIVATED', resType: 'workflow', resId: 'wf_data_pipeline', userId: adminUser.id, orgId: orgData.id, meta: {} },
    { type: 'USER_LOGIN', resType: 'user', resId: adminUser.id, userId: adminUser.id, orgId: orgPlatform.id, meta: { ip: '10.0.1.5' } },
    { type: 'USER_LOGIN', resType: 'user', resId: devUser.id, userId: devUser.id, orgId: orgPlatform.id, meta: { ip: '10.0.1.10' } },
    { type: 'RUN_STARTED', resType: 'run', resId: 'run_seed_1', userId: null, orgId: orgData.id, meta: { workflowId: 'wf_data_pipeline' } },
    { type: 'RUN_COMPLETED', resType: 'run', resId: 'run_seed_1', userId: null, orgId: orgData.id, meta: { durationMs: 342000 } },
    { type: 'RUN_STARTED', resType: 'run', resId: 'run_seed_2', userId: null, orgId: orgData.id, meta: {} },
    { type: 'RUN_COMPLETED', resType: 'run', resId: 'run_seed_2', userId: null, orgId: orgData.id, meta: {} },
    { type: 'RUN_STARTED', resType: 'run', resId: 'run_seed_8', userId: null, orgId: orgData.id, meta: {} },
    { type: 'RUN_FAILED', resType: 'run', resId: 'run_seed_8', userId: null, orgId: orgData.id, meta: { error: 'Connection timeout to data source' } },
    { type: 'WORKFLOW_CREATED', resType: 'workflow', resId: 'wf_report_gen', userId: analystUser.id, orgId: orgData.id, meta: {} },
    { type: 'SCHEDULE_CREATED', resType: 'schedule', resId: 'sched_daily_pipeline', userId: devUser.id, orgId: orgData.id, meta: { cron: '0 2 * * *' } },
    { type: 'SCHEDULE_FIRED', resType: 'schedule', resId: 'sched_daily_pipeline', userId: null, orgId: orgData.id, meta: {} },
    { type: 'WORKER_REGISTERED', resType: 'worker', resId: 'worker_primary', userId: null, orgId: orgPlatform.id, meta: { hostname: 'conduit-worker-prod-01.internal' } },
    { type: 'WORKER_REGISTERED', resType: 'worker', resId: 'worker_secondary', userId: null, orgId: orgPlatform.id, meta: {} },
    { type: 'PERMISSION_DENIED', resType: 'workflow', resId: 'wf_data_pipeline', userId: viewerUser.id, orgId: orgData.id, meta: { permission: 'workflow:execute' } },
    { type: 'API_KEY_CREATED', resType: 'api_key', resId: 'apikey_dev', userId: devUser.id, orgId: orgPlatform.id, meta: { name: 'CI/CD Key' } },
    { type: 'WORKFLOW_UPDATED', resType: 'workflow', resId: 'wf_data_pipeline', userId: devUser.id, orgId: orgData.id, meta: { version: 3 } },
    { type: 'USER_LOGIN', resType: 'user', resId: operatorUser.id, userId: operatorUser.id, orgId: orgPlatform.id, meta: {} },
    { type: 'SCHEDULE_UPDATED', resType: 'schedule', resId: 'sched_weekly_report', userId: adminUser.id, orgId: orgData.id, meta: {} },
    { type: 'RUN_CANCELLED', resType: 'run', resId: 'run_seed_3', userId: operatorUser.id, orgId: orgData.id, meta: { reason: 'Manual cancellation' } },
  ];

  for (const entry of auditEntries) {
    await prisma.auditLog.create({
      data: {
        eventType: entry.type,
        resourceType: entry.resType,
        resourceId: entry.resId,
        userId: entry.userId,
        organizationId: entry.orgId,
        metadata: entry.meta,
      },
    });
  }

  console.log('Audit logs created');

  // Metrics
  const metricNames = ['run.success_rate', 'run.avg_duration_ms', 'queue.depth', 'worker.active_count'];
  for (let i = 0; i < 20; i++) {
    const name = metricNames[i % metricNames.length]!;
    await prisma.metric.create({
      data: {
        name,
        value: Math.random() * 100,
        labels: { workflow: 'wf_data_pipeline', environment: 'production' },
        recordedAt: new Date(now.getTime() - i * 3600000),
        organizationId: orgData.id,
      },
    });
  }

  console.log('Metrics created');
  console.log('✓ Seed complete');
}

main()
  .catch(e => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
