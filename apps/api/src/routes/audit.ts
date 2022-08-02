import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { getContainer } from '../container.js';
import { PrismaAuditRepository } from '../repositories/PrismaAuditRepository.js';

export function createAuditRouter(): Router {
  const router = Router();
  router.use(requireAuth());

  router.get('/', requirePermission('audit:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma } = getContainer();
      const repo = new PrismaAuditRepository(prisma);

      const result = await repo.findAll(req.user!.organizationId, {
        eventType: req.query['eventType'] as string | undefined,
        userId: req.query['userId'] as string | undefined,
        resourceType: req.query['resourceType'] as string | undefined,
        fromDate: req.query['fromDate'] ? new Date(String(req.query['fromDate'])) : undefined,
        toDate: req.query['toDate'] ? new Date(String(req.query['toDate'])) : undefined,
        page: req.query['page'] ? parseInt(String(req.query['page']), 10) : undefined,
        limit: req.query['limit'] ? parseInt(String(req.query['limit']), 10) : undefined,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
