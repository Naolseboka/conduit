import { Router, Request, Response } from 'express';
import { getContainer } from '../container.js';

export function createHealthRouter(): Router {
  const router = Router();

  router.get('/health', async (_req: Request, res: Response) => {
    const { prisma, redis, queueManager } = getContainer();

    const checks: Record<string, 'ok' | 'error'> = {};

    try {
      await prisma.$queryRaw`SELECT 1`;
      checks['database'] = 'ok';
    } catch {
      checks['database'] = 'error';
    }

    try {
      await redis.ping();
      checks['redis'] = 'ok';
    } catch {
      checks['redis'] = 'error';
    }

    checks['queue'] = queueManager.isConnected() ? 'ok' : 'error';

    const allOk = Object.values(checks).every(v => v === 'ok');

    res.status(allOk ? 200 : 503).json({
      status: allOk ? 'healthy' : 'degraded',
      version: process.env['npm_package_version'] ?? '1.8.0',
      uptime: process.uptime(),
      checks,
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/health/ready', async (_req: Request, res: Response) => {
    try {
      await getContainer().prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ ready: true });
    } catch {
      res.status(503).json({ ready: false });
    }
  });

  router.get('/health/live', (_req: Request, res: Response) => {
    res.status(200).json({ alive: true });
  });

  return router;
}
