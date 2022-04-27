import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permissions.js';
import { getContainer } from '../container.js';
import { PrismaWorkflowRepository } from '../repositories/PrismaWorkflowRepository.js';
import { ValidationError, ConflictError } from '@conduit/shared';
import { WorkflowIndexer } from '@conduit/search';
import { Workflow } from '@conduit/domain';

const CreateWorkflowSchema = z.object({
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
  definition: z.object({
    version: z.number().int().positive(),
    steps: z.array(z.object({
      id: z.string(),
      name: z.string(),
      type: z.string(),
      config: z.record(z.unknown()),
      retryPolicy: z.object({
        maxAttempts: z.number(),
        backoffType: z.enum(['fixed', 'exponential', 'linear']),
        initialDelayMs: z.number(),
      }).optional(),
      timeout: z.number().optional(),
      dependsOn: z.array(z.string()).optional(),
    })),
    timeout: z.number().optional(),
    concurrencyLimit: z.number().optional(),
    tags: z.array(z.string()).optional(),
  }),
  tags: z.array(z.string()).default([]),
});

const UpdateWorkflowSchema = CreateWorkflowSchema.partial().omit({ slug: true });

export function createWorkflowsRouter(): Router {
  const router = Router();
  router.use(requireAuth());

  const getRepo = (req: Request) => {
    const { prisma } = getContainer();
    return new PrismaWorkflowRepository(prisma);
  };

  router.get('/', requirePermission('workflow:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizationId = req.user!.organizationId;
      const repo = getRepo(req);

      const result = await repo.findAll({
        organizationId,
        status: req.query['status'] as string | undefined,
        tags: req.query['tags'] ? String(req.query['tags']).split(',') : undefined,
        search: req.query['q'] as string | undefined,
        page: req.query['page'] ? parseInt(String(req.query['page']), 10) : undefined,
        limit: req.query['limit'] ? parseInt(String(req.query['limit']), 10) : undefined,
      });

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requirePermission('workflow:view'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const repo = getRepo(req);
      const workflow = await repo.findById(req.params['id']!);
      res.json(workflow);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requirePermission('workflow:create'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = CreateWorkflowSchema.safeParse(req.body);
      if (!validated.success) {
        throw new ValidationError('Invalid workflow definition', { errors: validated.error.flatten() });
      }

      const { prisma, auditLogger, searchIndex } = getContainer();
      const repo = new PrismaWorkflowRepository(prisma);

      // Check slug uniqueness
      const existing = await prisma.workflow.findFirst({
        where: { slug: validated.data.slug, organizationId: req.user!.organizationId },
      });
      if (existing) {
        throw new ConflictError(`Workflow with slug '${validated.data.slug}' already exists`);
      }

      const workflow = await repo.create({
        ...validated.data,
        organizationId: req.user!.organizationId,
        createdById: req.user!.userId,
      });

      // Index for search
      const indexer = new WorkflowIndexer(searchIndex);
      const record = workflow as {
        id: string;
        name: string;
        organizationId: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
      };
      indexer.handleEvent('created', new Workflow({
        id: record.id,
        name: record.name,
        organizationId: record.organizationId,
        status: record.status.toLowerCase() as 'draft' | 'active' | 'archived',
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      }));

      await auditLogger.logWorkflowCreated(record.id, req.user!.userId, req.user!.organizationId);

      res.status(201).json(workflow);
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', requirePermission('workflow:update'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = UpdateWorkflowSchema.safeParse(req.body);
      if (!validated.success) {
        throw new ValidationError('Invalid update payload', { errors: validated.error.flatten() });
      }

      const { prisma, searchIndex } = getContainer();
      const repo = new PrismaWorkflowRepository(prisma);
      const workflow = await repo.updateById(req.params['id']!, validated.data);

      // BUG (TASK-018): handleEvent called with 'updated' — WorkflowIndexer
      // does NOT update the index for 'updated' events.
      const indexer = new WorkflowIndexer(searchIndex);
      const record = workflow as {
        id: string;
        name: string;
        organizationId: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
      };
      indexer.handleEvent('updated', new Workflow({
        id: record.id,
        name: record.name,
        organizationId: record.organizationId,
        status: record.status.toLowerCase() as 'draft' | 'active' | 'archived',
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      }));

      res.json(workflow);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', requirePermission('workflow:delete'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const repo = getRepo(req);
      await repo.delete(req.params['id']!);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/activate', requirePermission('workflow:update'), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { prisma } = getContainer();
      const repo = new PrismaWorkflowRepository(prisma);
      const workflow = await repo.findById(req.params['id']!);
      if (!workflow) {
        throw new ValidationError('Workflow not found');
      }
      const updated = await repo.updateById(workflow.id, { status: 'ACTIVE' });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
