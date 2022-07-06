import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { getContainer } from '../container.js';
import { Granularity } from '@conduit/analytics';

type RunSummary = {
  id: string;
  workflowId: string;
  status: string;
  startedAt: Date | null;
  completedAt: Date | null;
  organizationId: string;
};

export function createAnalyticsRouter(): Router {
  const router = Router();
  router.use(requireAuth());

  router.get('/summary', requirePermission('analytics:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma, analyticsEngine } = getContainer();
      const orgId = req.user!.organizationId;

      const runs: RunSummary[] = await prisma.workflowRun.findMany({
        where: { organizationId: orgId },
        select: {
          id: true,
          workflowId: true,
          status: true,
          startedAt: true,
          completedAt: true,
          organizationId: true,
        },
      });

      const runsForAnalytics = runs.map((r: RunSummary) => ({
        id: r.id,
        workflowId: r.workflowId,
        status: r.status,
        startedAt: r.startedAt ?? new Date(),
        completedAt: r.completedAt,
        durationMs: r.startedAt && r.completedAt
          ? r.completedAt.getTime() - r.startedAt.getTime()
          : null,
        organizationId: r.organizationId,
      }));

      const throughput = analyticsEngine.getThroughput(runsForAnalytics, 86400000); // 24h
      const healthScores = analyticsEngine.computeHealthScores(runsForAnalytics);

      res.json({
        throughput,
        topWorkflows: healthScores.slice(0, 5),
        totalRuns: runs.length,
        activeRuns: runs.filter((r: RunSummary) => ['PENDING', 'RUNNING'].includes(r.status)).length,
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/runs', requirePermission('analytics:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma, analyticsEngine } = getContainer();
      const orgId = req.user!.organizationId;
      const granularity = (req.query['granularity'] as Granularity) || 'day';

      const runs: RunSummary[] = await prisma.workflowRun.findMany({
        where: { organizationId: orgId },
        select: {
          id: true,
          workflowId: true,
          status: true,
          startedAt: true,
          completedAt: true,
          organizationId: true,
        },
      });

      const runsForAnalytics = runs
        .filter((r: RunSummary) => r.startedAt)
        .map((r: RunSummary) => ({
          id: r.id,
          workflowId: r.workflowId,
          status: r.status,
          startedAt: r.startedAt!,
          completedAt: r.completedAt,
          durationMs: r.startedAt && r.completedAt
            ? r.completedAt.getTime() - r.startedAt.getTime()
            : null,
          organizationId: r.organizationId,
        }));

      const result = analyticsEngine.aggregateRuns(runsForAnalytics, granularity);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/reports', requirePermission('analytics:export'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma, analyticsEngine } = getContainer();
      const orgId = req.user!.organizationId;

      const startDate = req.query['startDate']
        ? new Date(String(req.query['startDate']))
        : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const endDate = req.query['endDate']
        ? new Date(String(req.query['endDate']))
        : new Date();

      const format = req.query['format'] === 'csv' ? 'csv' : 'json';

      const runs: RunSummary[] = await prisma.workflowRun.findMany({
        where: {
          organizationId: orgId,
          startedAt: { gte: startDate, lte: endDate },
        },
        select: {
          id: true,
          workflowId: true,
          status: true,
          startedAt: true,
          completedAt: true,
          organizationId: true,
        },
      });

      const runsForAnalytics = runs
        .filter((r: RunSummary) => r.startedAt)
        .map((r: RunSummary) => ({
          id: r.id,
          workflowId: r.workflowId,
          status: r.status,
          startedAt: r.startedAt!,
          completedAt: r.completedAt,
          durationMs: r.startedAt && r.completedAt
            ? r.completedAt.getTime() - r.startedAt.getTime()
            : null,
          organizationId: r.organizationId,
        }));

      const report = analyticsEngine.buildReport(runsForAnalytics, {
        organizationId: orgId,
        startDate,
        endDate,
        format,
      });

      if (format === 'csv') {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="report-${orgId}.csv"`);
        res.send(report.content);
      } else {
        res.json(report);
      }
    } catch (err) {
      next(err);
    }
  });

  return router;
}
