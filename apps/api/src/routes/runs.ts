import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { getContainer } from '../container.js';
import { PrismaRunRepository } from '../repositories/PrismaRunRepository.js';
import { PrismaWorkflowRepository } from '../repositories/PrismaWorkflowRepository.js';
import { ValidationError, NotFoundError } from '@conduit/shared';
import { PRIORITY_VALUES } from '@conduit/domain';

const TriggerRunSchema = z.object({
  input: z.record(z.unknown()).default({}),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'CRITICAL']).default('NORMAL'),
  triggeredBy: z.enum(['MANUAL', 'API', 'SCHEDULE', 'EVENT', 'RETRY']).default('API'),
});

export function createRunsRouter(): Router {
  const router = Router();
  router.use(requireAuth());

  router.get('/', requirePermission('run:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma, redis } = getContainer();
      const repo = new PrismaRunRepository(prisma, redis);

      const result = await repo.findAll({
        organizationId: req.user!.organizationId,
        workflowId: req.query['workflowId'] as string | undefined,
        status: req.query['status'] as string | undefined,
        page: req.query['page'] ? parseInt(String(req.query['page']), 10) : undefined,
        limit: req.query['limit'] ? parseInt(String(req.query['limit']), 10) : undefined,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requirePermission('run:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma, redis } = getContainer();
      const repo = new PrismaRunRepository(prisma, redis);
      const run = await repo.findById(req.params['id']!);
      res.json(run);
    } catch (err) {
      next(err);
    }
  });

  router.post('/trigger/:workflowId', requirePermission('workflow:execute'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = TriggerRunSchema.safeParse(req.body);
      if (!validated.success) {
        throw new ValidationError('Invalid trigger payload', { errors: validated.error.flatten() });
      }

      const { prisma, redis, queueManager, auditLogger } = getContainer();
      const workflowRepo = new PrismaWorkflowRepository(prisma);
      const runRepo = new PrismaRunRepository(prisma, redis);

      const workflow = await workflowRepo.findById(req.params['workflowId']!);
      if (!workflow) {
        throw new NotFoundError('Workflow', req.params['workflowId']!);
      }

      if (workflow.status !== 'active') {
        throw new ValidationError(`Workflow is not active (status: ${workflow.status})`);
      }

      const run = await runRepo.create({
        workflowId: workflow.id,
        status: 'PENDING',
        triggeredBy: validated.data.triggeredBy,
        priority: validated.data.priority,
        organizationId: req.user!.organizationId,
        input: validated.data.input,
      });

      await queueManager.enqueueRun({
        id: run.id,
        runId: run.id,
        data: {
          payload: { input: validated.data.input },
          priority: PRIORITY_VALUES[validated.data.priority],
        },
      });
      await auditLogger.logRunStarted(run.id, workflow.id, req.user!.organizationId);

      res.status(202).json(run);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/cancel', requirePermission('run:cancel'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma, redis } = getContainer();
      const repo = new PrismaRunRepository(prisma, redis);
      await repo.cancel(req.params['id']!);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
