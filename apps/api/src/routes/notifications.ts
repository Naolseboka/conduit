import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getContainer } from '../container.js';
import { PrismaNotificationRepository } from '../repositories/PrismaNotificationRepository.js';

export function createNotificationsRouter(): Router {
  const router = Router();
  router.use(requireAuth());

  router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma } = getContainer();
      const repo = new PrismaNotificationRepository(prisma);
      const result = await repo.findAll(req.user!.organizationId, {
        recipientId: req.user!.userId,
        status: req.query['status'] as string | undefined,
        page: req.query['page'] ? parseInt(String(req.query['page']), 10) : undefined,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
