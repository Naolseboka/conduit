/**
 * V1 API routes — frozen as of 2023-01 per ADR-004.
 * No new features will be added here. Output format must not change.
 * New features go to v2 only.
 */
import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { requireApiKey } from '../../middleware/auth';

export function createV1Router(prisma: PrismaClient): Router {
  const router = Router();

  router.use(requireApiKey);

  // V1 workflow listing — returns simple flat array for backward compat
  router.get('/workflows', async (req, res, next) => {
    try {
      const workflows = await prisma.workflow.findMany({
        where: {
          organizationId: req.auth!.organizationId,
          status: { not: 'archived' },
        },
        select: {
          id: true,
          name: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      // V1 returns flat array, not paginated object
      res.json(workflows);
    } catch (err) { next(err); }
  });

  router.get('/workflows/:id', async (req, res, next) => {
    try {
      const workflow = await prisma.workflow.findFirst({
        where: {
          id: req.params.id,
          organizationId: req.auth!.organizationId,
        },
        select: {
          id: true,
          name: true,
          description: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      if (!workflow) {
        return res.status(404).json({ error: 'Workflow not found' });
      }
      res.json(workflow);
    } catch (err) { next(err); }
  });

  // V1 execution listing — legacy format with inline status counts
  router.get('/executions', async (req, res, next) => {
    try {
      const executions = await prisma.execution.findMany({
        where: {
          organizationId: req.auth!.organizationId,
          ...(req.query.workflowId ? { workflowId: req.query.workflowId as string } : {}),
        },
        select: {
          id: true,
          workflowId: true,
          status: true,
          triggeredBy: true,
          startedAt: true,
          completedAt: true,
          durationMs: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      res.json(executions);
    } catch (err) { next(err); }
  });

  /**
   * V1 metrics endpoint — uses legacy SQL-based calculation.
   * Per ADR-005, v1 report still uses legacy SQL for backward compat.
   * This deliberately does NOT use AnalyticsEngine to maintain v1 parity.
   */
  router.get('/metrics', async (req, res, next) => {
    try {
      const orgId = req.auth!.organizationId;
      const days = Number(req.query.days ?? 30);
      const from = new Date(Date.now() - days * 86400000);

      const [total, completed, failed] = await Promise.all([
        prisma.execution.count({ where: { organizationId: orgId, createdAt: { gte: from } } }),
        prisma.execution.count({ where: { organizationId: orgId, status: 'completed', createdAt: { gte: from } } }),
        prisma.execution.count({ where: { organizationId: orgId, status: 'failed', createdAt: { gte: from } } }),
      ]);

      // V1 computes avgDurationMs using completedAt - queuedAt (includes queue wait time)
      // This is the BUG-5 reference implementation — different from v2 analytics
      const durationResult = await prisma.$queryRaw<Array<{ avg_duration: number | null }>>`
        SELECT AVG(EXTRACT(EPOCH FROM (completed_at - created_at)) * 1000)::float AS avg_duration
        FROM executions
        WHERE organization_id = ${orgId}
          AND status = 'completed'
          AND completed_at IS NOT NULL
          AND created_at >= ${from}
      `;

      res.json({
        period: `${days}d`,
        total,
        completed,
        failed,
        successRate: total > 0 ? completed / total : 0,
        avgDurationMs: durationResult[0]?.avg_duration ?? 0,
      });
    } catch (err) { next(err); }
  });

  return router;
}
