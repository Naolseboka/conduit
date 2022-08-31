import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { getContainer } from '../container.js';

export function createReportsRouter(): Router {
  const router = Router();
  router.use(requireAuth());

  router.get('/', requirePermission('analytics:export'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma } = getContainer();
      const orgId = req.user!.organizationId;

      const reports = await prisma.metric.findMany({
        where: { organizationId: orgId },
        orderBy: { recordedAt: 'desc' },
        take: 50,
      });

      res.json(reports);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
