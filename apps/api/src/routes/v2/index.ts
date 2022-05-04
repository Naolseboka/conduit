import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { PrismaWorkflowRepository } from '../../repositories/PrismaWorkflowRepository';
import { PrismaExecutionRepository } from '../../repositories/PrismaExecutionRepository';
import { PrismaJobRepository } from '../../repositories/PrismaJobRepository';
import { Workflow, WorkflowVersion, Execution, Job, Schedule } from '@conduit/domain';
import { generateId, validateCronExpression } from '@conduit/shared';
import { requireApiKey } from '../../middleware/auth';
import { z } from 'zod';
import { AnalyticsEngine } from '@conduit/analytics';

export function createV2Router(prisma: PrismaClient): Router {
  const router = Router();
  const workflowRepo = new PrismaWorkflowRepository(prisma);
  const executionRepo = new PrismaExecutionRepository(prisma);
  const jobRepo = new PrismaJobRepository(prisma);
  const analyticsEngine = new AnalyticsEngine();

  router.use(requireApiKey);

  // ── Workflows ──────────────────────────────────────────────────────────────

  router.get('/workflows', async (req, res, next) => {
    try {
      const result = await workflowRepo.findByOrganization(req.auth!.organizationId, {
        page: Number(req.query.page ?? 1),
        limit: Number(req.query.limit ?? 20),
      }, {
        status: req.query.status as 'draft' | 'active' | 'archived' | undefined,
      });
      res.json(result);
    } catch (err) { next(err); }
  });

  router.get('/workflows/:id', async (req, res, next) => {
    try {
      const workflow = await workflowRepo.findById(req.params.id);
      if (!workflow || workflow.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Workflow not found', code: 'NOT_FOUND' });
      }
      res.json(workflow.toJSON());
    } catch (err) { next(err); }
  });

  const createWorkflowSchema = z.object({
    name: z.string().min(1).max(200),
    description: z.string().optional(),
  });

  router.post('/workflows', async (req, res, next) => {
    try {
      const body = createWorkflowSchema.parse(req.body);
      const workflow = new Workflow({
        id: generateId('wf'),
        name: body.name,
        organizationId: req.auth!.organizationId,
        description: body.description,
        status: 'draft',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      const saved = await workflowRepo.save(workflow);
      res.status(201).json(saved.toJSON());
    } catch (err) { next(err); }
  });

  const publishVersionSchema = z.object({
    version: z.string(),
    stepDefinitions: z.array(z.object({
      name: z.string(),
      type: z.string(),
      config: z.record(z.unknown()),
      dependencies: z.array(z.string()),
    })),
    inputSchema: z.record(z.unknown()).optional(),
    outputSchema: z.record(z.unknown()).optional(),
  });

  router.post('/workflows/:id/publish', async (req, res, next) => {
    try {
      const body = publishVersionSchema.parse(req.body);
      const workflow = await workflowRepo.findById(req.params.id);
      if (!workflow || workflow.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
      }

      const version = await prisma.workflowVersion.create({
        data: {
          id: generateId('ver'),
          workflowId: workflow.id,
          version: body.version,
          stepDefinitions: body.stepDefinitions,
          inputSchema: body.inputSchema ?? {},
          outputSchema: body.outputSchema ?? {},
        },
      });

      workflow.publishVersion(version.id);
      await workflowRepo.update(workflow);

      res.status(201).json({ versionId: version.id, workflowId: workflow.id });
    } catch (err) { next(err); }
  });

  router.patch('/workflows/:id', async (req, res, next) => {
    try {
      const workflow = await workflowRepo.findById(req.params.id);
      if (!workflow || workflow.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
      }
      if (req.body.status === 'archived') workflow.archive();
      else if (req.body.status === 'active') workflow.activate();
      else if (req.body.status === 'draft') workflow.draft();
      await workflowRepo.update(workflow);
      res.json(workflow.toJSON());
    } catch (err) { next(err); }
  });

  router.delete('/workflows/:id', async (req, res, next) => {
    try {
      const workflow = await workflowRepo.findById(req.params.id);
      if (!workflow || workflow.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
      }
      await workflowRepo.delete(workflow.id);
      res.status(204).send();
    } catch (err) { next(err); }
  });

  // ── Executions ─────────────────────────────────────────────────────────────

  router.get('/executions', async (req, res, next) => {
    try {
      const result = await executionRepo.findByOrganization(req.auth!.organizationId, {
        page: Number(req.query.page ?? 1),
        limit: Number(req.query.limit ?? 20),
      }, {
        workflowId: req.query.workflowId as string | undefined,
        status: req.query.status as any,
      });
      res.json(result);
    } catch (err) { next(err); }
  });

  router.get('/executions/:id', async (req, res, next) => {
    try {
      const execution = await executionRepo.findById(req.params.id);
      if (!execution || execution.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
      }
      res.json(execution.toJSON());
    } catch (err) { next(err); }
  });

  const triggerExecutionSchema = z.object({
    workflowId: z.string(),
    input: z.record(z.unknown()).optional(),
  });

  router.post('/executions', async (req, res, next) => {
    try {
      const body = triggerExecutionSchema.parse(req.body);
      const workflow = await workflowRepo.findById(body.workflowId);
      if (!workflow || workflow.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Workflow not found', code: 'NOT_FOUND' });
      }
      if (!workflow.canExecute()) {
        return res.status(409).json({ error: 'Workflow is not active or has no version', code: 'WORKFLOW_NOT_EXECUTABLE' });
      }

      const execution = new Execution({
        id: generateId('exec'),
        workflowId: workflow.id,
        versionId: workflow.currentVersionId!,
        status: 'pending',
        triggeredBy: 'api',
        input: body.input ?? {},
        retryCount: 0,
        organizationId: req.auth!.organizationId,
        createdAt: new Date(),
      });

      const saved = await executionRepo.save(execution);
      res.status(202).json(saved.toJSON());
    } catch (err) { next(err); }
  });

  router.post('/executions/:id/cancel', async (req, res, next) => {
    try {
      const execution = await executionRepo.findById(req.params.id);
      if (!execution || execution.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
      }
      execution.cancel();
      await executionRepo.update(execution);
      res.json(execution.toJSON());
    } catch (err) { next(err); }
  });

  router.get('/executions/:id/jobs', async (req, res, next) => {
    try {
      const execution = await executionRepo.findById(req.params.id);
      if (!execution || execution.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
      }
      const jobs = await jobRepo.findByExecution(req.params.id);
      res.json({ data: jobs.map(j => j.toJSON()), meta: { total: jobs.length } });
    } catch (err) { next(err); }
  });

  // ── Schedules ──────────────────────────────────────────────────────────────

  router.get('/schedules', async (req, res, next) => {
    try {
      const rows = await prisma.schedule.findMany({
        where: {
          workflow: { organizationId: req.auth!.organizationId },
          ...(req.query.workflowId ? { workflowId: req.query.workflowId as string } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: Number(req.query.limit ?? 50),
        skip: (Number(req.query.page ?? 1) - 1) * Number(req.query.limit ?? 50),
      });
      res.json({ data: rows });
    } catch (err) { next(err); }
  });

  const createScheduleSchema = z.object({
    workflowId: z.string(),
    name: z.string(),
    cronExpression: z.string(),
    timezone: z.string().default('UTC'),
  });

  router.post('/schedules', async (req, res, next) => {
    try {
      const body = createScheduleSchema.parse(req.body);
      const validation = validateCronExpression(body.cronExpression);
      if (!validation.valid) {
        return res.status(400).json({ error: 'Invalid cron expression', code: 'INVALID_CRON', details: validation.errors });
      }

      const workflow = await workflowRepo.findById(body.workflowId);
      if (!workflow || workflow.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Workflow not found', code: 'NOT_FOUND' });
      }

      const schedule = await prisma.schedule.create({
        data: {
          workflowId: body.workflowId,
          name: body.name,
          cronExpression: body.cronExpression,
          timezone: body.timezone,
          isActive: true,
        },
      });

      res.status(201).json(schedule);
    } catch (err) { next(err); }
  });

  router.delete('/schedules/:id', async (req, res, next) => {
    try {
      const schedule = await prisma.schedule.findUnique({
        where: { id: req.params.id },
        include: { workflow: { select: { organizationId: true } } },
      });
      if (!schedule || schedule.workflow.organizationId !== req.auth!.organizationId) {
        return res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
      }
      await prisma.schedule.delete({ where: { id: req.params.id } });
      res.status(204).send();
    } catch (err) { next(err); }
  });

  // ── Analytics ──────────────────────────────────────────────────────────────

  router.get('/analytics/summary', async (req, res, next) => {
    try {
      const orgId = req.auth!.organizationId;
      const days = Number(req.query.days ?? 30);
      const to = new Date();
      const from = new Date(to.getTime() - days * 86400000);

      const executions = await executionRepo.findCompletedInRange(orgId, from, to);
      const records = executions.map(e => ({
        id: e.id,
        workflowId: e.workflowId,
        status: e.status.getValue(),
        startedAt: e.startedAt ?? e.createdAt,
        completedAt: e.completedAt,
        durationMs: e.durationMs,
        organizationId: e.organizationId,
      })) as any[];

      const analytics = analyticsEngine.compute(records, { organizationId: orgId, from, to });
      res.json(analytics);
    } catch (err) { next(err); }
  });

  // ── Workers ────────────────────────────────────────────────────────────────

  router.get('/workers', async (req, res, next) => {
    try {
      const poolId = req.query.poolId as string | undefined;
      const rows = await prisma.worker.findMany({
        where: poolId ? { poolId } : {},
        orderBy: { lastHeartbeatAt: 'desc' },
        take: 100,
      });
      res.json({ data: rows });
    } catch (err) { next(err); }
  });

  return router;
}
