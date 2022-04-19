import { createApp } from './app';
import prisma from './db/prisma';

const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '0.0.0.0';

const app = createApp(prisma);

const server = app.listen(PORT, HOST, () => {
  console.log(`[Conduit API] Listening on http://${HOST}:${PORT}`);
  console.log(`[Conduit API] Environment: ${process.env.NODE_ENV ?? 'development'}`);
});

process.on('SIGTERM', () => {
  console.log('[Conduit API] Received SIGTERM, shutting down gracefully...');
  server.close(async () => {
    await prisma.$disconnect();
    console.log('[Conduit API] Server closed.');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('[Conduit API] Received SIGINT, shutting down...');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
});

export default server;
