import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { getContainer } from '../container.js';
import { PrismaWorkerRepository } from '../repositories/PrismaWorkerRepository.js';

export function createWorkersRouter(): Router {
  const router = Router();
  router.use(requireAuth());

  const getRepo = () => {
    const { prisma } = getContainer();
    return new PrismaWorkerRepository(prisma);
  };

  router.get('/', requirePermission('worker:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const repo = getRepo();
      const workers = await repo.findAll(req.user!.organizationId);
      res.json(workers);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requirePermission('worker:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const repo = getRepo();
      const worker = await repo.findById(req.params['id']!);
      res.json(worker);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/drain', requirePermission('worker:manage'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma } = getContainer();
      await prisma.worker.update({
        where: { id: req.params['id']! },
        data: { status: 'DRAINING' },
      });
      res.json({ message: 'Worker draining initiated' });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
