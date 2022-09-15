import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';

vi.mock('../../src/container.js', () => ({
  getContainer: vi.fn(() => ({
    config: {
      auth: { jwtSecret: 'test-secret', jwtExpiry: '1h', apiKeySalt: 'salt' },
      redis: { url: 'redis://localhost:6379', queuePrefix: 'test', cachePrefix: 'test', cacheTtl: 60 },
      scheduler: { intervalMs: 30000, lockTtlMs: 60000 },
      worker: { staleTtlMs: 1800000, heartbeatIntervalMs: 30000 },
      port: 3000,
    },
    prisma: {
      $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    },
    redis: {
      ping: vi.fn().mockResolvedValue('PONG'),
    },
    queueManager: {
      isConnected: vi.fn().mockReturnValue(true),
    },
    schedulerEngine: {
      start: vi.fn(),
      stop: vi.fn(),
    },
    permissionEngine: {
      check: vi.fn().mockReturnValue(true),
    },
    auditLogger: {
      logPermissionDenied: vi.fn().mockResolvedValue(undefined),
    },
    searchIndex: {},
    analyticsEngine: {},
    notificationService: {},
  })),
  resetContainer: vi.fn(),
}));

describe('Health routes', () => {
  const app = createApp();

  it('GET /health returns 200 when all checks pass', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('healthy');
    expect(response.body.checks).toBeDefined();
  });

  it('GET /health/live returns alive', async () => {
    const response = await request(app).get('/health/live');
    expect(response.status).toBe(200);
    expect(response.body.alive).toBe(true);
  });

  it('GET /health/ready returns ready', async () => {
    const response = await request(app).get('/health/ready');
    expect(response.status).toBe(200);
    expect(response.body.ready).toBe(true);
  });
});
