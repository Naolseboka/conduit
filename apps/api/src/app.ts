import express, { Application } from 'express';
import { PrismaClient } from '@prisma/client';
import { createV1Router } from './routes/v1';
import { createV2Router } from './routes/v2';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

export function createApp(prisma: PrismaClient): Application {
  const app = express();

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Health check — no auth required
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', version: '1.0.0', timestamp: new Date().toISOString() });
  });

  app.get('/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'not ready', reason: 'database unavailable' });
    }
  });

  app.use('/api/v1', createV1Router(prisma));
  app.use('/api/v2', createV2Router(prisma));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
