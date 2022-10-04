'use strict';

// replaced by SchedulerEngine in 2022, kept for reference
const cronRunner = require('./cronRunner');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function start() {
  console.log('[scheduler-v1] Starting legacy cron scheduler (DEPRECATED)');
  console.log('[scheduler-v1] This scheduler has no distributed locking and no timezone support.');

  const schedules = await loadSchedules();
  console.log(`[scheduler-v1] Loaded ${schedules.length} active schedules`);

  for (const schedule of schedules) {
    cronRunner.register(schedule.cronExpression, async () => {
      console.log(`[scheduler-v1] Firing schedule ${schedule.id} for workflow ${schedule.workflowId}`);
      try {
        await prisma.execution.create({
          data: {
            workflowId: schedule.workflowId,
            versionId: schedule.workflowVersionId || 'unknown',
            organizationId: schedule.organizationId,
            status: 'pending',
            triggeredBy: 'schedule',
            input: {},
            retryCount: 0,
          },
        });
        await prisma.schedule.update({
          where: { id: schedule.id },
          data: { lastRunAt: new Date(), lastRunStatus: 'success' },
        });
      } catch (err) {
        console.error(`[scheduler-v1] Failed to fire schedule ${schedule.id}:`, err.message);
        await prisma.schedule.update({
          where: { id: schedule.id },
          data: { lastRunAt: new Date(), lastRunStatus: 'failed' },
        }).catch(() => {});
      }
    });
  }

  cronRunner.start();
}

async function loadSchedules() {
  return prisma.schedule.findMany({
    where: { isActive: true },
  });
}

start().catch(err => {
  console.error('[scheduler-v1] Fatal error:', err);
  process.exit(1);
});
