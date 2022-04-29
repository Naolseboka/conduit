import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { getContainer } from '../container.js';
import { PrismaScheduleRepository } from '../repositories/PrismaScheduleRepository.js';
import { ValidationError } from '@conduit/shared';
import { CronParser } from '@conduit/scheduler';

const ScheduleSchema = z.object({
  workflowId: z.string(),
  cronExpression: z.string(),
  timezone: z.string().default('UTC'),
  isActive: z.boolean().default(true),
});

export function createSchedulesRouter(): Router {
  const router = Router();
  router.use(requireAuth());

  const getRepo = () => {
    const { prisma } = getContainer();
    return new PrismaScheduleRepository(prisma);
  };

  router.get('/', requirePermission('schedule:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const repo = getRepo();
      const result = await repo.findAll(
        req.user!.organizationId,
        req.query['page'] ? parseInt(String(req.query['page']), 10) : 1,
        req.query['limit'] ? parseInt(String(req.query['limit']), 10) : 20,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requirePermission('schedule:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const repo = getRepo();
      const schedule = await repo.findById(req.params['id']!);
      res.json(schedule);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requirePermission('schedule:manage'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = ScheduleSchema.safeParse(req.body);
      if (!validated.success) {
        throw new ValidationError('Invalid schedule', { errors: validated.error.flatten() });
      }

      if (!CronParser.isValid(validated.data.cronExpression)) {
        throw new ValidationError(`Invalid cron expression: ${validated.data.cronExpression}`);
      }

      const repo = getRepo();
      const nextRunAt = validated.data.isActive
        ? CronParser.getNextDate(validated.data.cronExpression, new Date())
        : undefined;

      const schedule = await repo.create({
        ...validated.data,
        organizationId: req.user!.organizationId,
        nextRunAt,
      });

      res.status(201).json(schedule);
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', requirePermission('schedule:manage'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const repo = getRepo();
      if (req.body.cronExpression && !CronParser.isValid(req.body.cronExpression)) {
        throw new ValidationError(`Invalid cron expression: ${req.body.cronExpression}`);
      }
      const schedule = await repo.update(req.params['id']!, req.body);
      res.json(schedule);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', requirePermission('schedule:manage'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const repo = getRepo();
      await repo.delete(req.params['id']!);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
