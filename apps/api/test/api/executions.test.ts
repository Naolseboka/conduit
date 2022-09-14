import request from 'supertest';
import { createApp } from '../../src/app';

jest.mock('../../src/db/prisma', () => ({
  __esModule: true,
  default: {
    workflow: { findUnique: jest.fn(), findMany: jest.fn() },
    workflowVersion: { create: jest.fn() },
    apiKey: { findUnique: jest.fn(), update: jest.fn() },
    execution: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
      findFirst: jest.fn(),
    },
    job: { findMany: jest.fn() },
    schedule: { findMany: jest.fn() },
    worker: { findMany: jest.fn() },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  },
}));

import prisma from '../../src/db/prisma';
const mockPrisma = prisma as jest.Mocked<typeof prisma>;

const TEST_ORG = 'org-exec-test';
const TEST_API_KEY = 'cdt_exectest123456789012345678901';

function setupAuth() {
  (mockPrisma.apiKey.findUnique as jest.Mock).mockResolvedValue({
    id: 'key-1',
    orgId: TEST_ORG,
    isRevoked: false,
    expiresAt: null,
  });
  (mockPrisma.apiKey.update as jest.Mock).mockResolvedValue({});
}

describe('POST /api/v2/executions', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(prisma as any);
    jest.clearAllMocks();
    setupAuth();
  });

  it('triggers execution for active workflow', async () => {
    (mockPrisma.workflow.findUnique as jest.Mock).mockResolvedValue({
      id: 'wf-active',
      name: 'Active WF',
      organizationId: TEST_ORG,
      status: 'active',
      currentVersionId: 'ver-1',
      description: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    (mockPrisma.execution.create as jest.Mock).mockResolvedValue({
      id: 'exec-1',
      workflowId: 'wf-active',
      versionId: 'ver-1',
      organizationId: TEST_ORG,
      status: 'pending',
      triggeredBy: 'api',
      input: {},
      output: {},
      startedAt: null,
      completedAt: null,
      durationMs: null,
      retryCount: 0,
      parentExecutionId: null,
      createdAt: new Date(),
    });

    const res = await request(app)
      .post('/api/v2/executions')
      .set('Authorization', `Bearer ${TEST_API_KEY}`)
      .send({ workflowId: 'wf-active' });

    expect(res.status).toBe(202);
    expect(res.body.status).toBe('pending');
    expect(res.body.triggeredBy).toBe('api');
  });

  it('returns 404 for non-existent workflow', async () => {
    (mockPrisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v2/executions')
      .set('Authorization', `Bearer ${TEST_API_KEY}`)
      .send({ workflowId: 'wf-missing' });

    expect(res.status).toBe(404);
  });

  it('returns 409 for draft workflow', async () => {
    (mockPrisma.workflow.findUnique as jest.Mock).mockResolvedValue({
      id: 'wf-draft',
      organizationId: TEST_ORG,
      status: 'draft',
      currentVersionId: null,
      name: 'Draft',
      description: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app)
      .post('/api/v2/executions')
      .set('Authorization', `Bearer ${TEST_API_KEY}`)
      .send({ workflowId: 'wf-draft' });

    expect(res.status).toBe(409);
  });
});

describe('POST /api/v2/executions/:id/cancel', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(prisma as any);
    jest.clearAllMocks();
    setupAuth();
  });

  it('cancels a pending execution', async () => {
    (mockPrisma.execution.findUnique as jest.Mock).mockResolvedValue({
      id: 'exec-2',
      workflowId: 'wf-1',
      versionId: 'ver-1',
      organizationId: TEST_ORG,
      status: 'pending',
      triggeredBy: 'api',
      input: {},
      output: {},
      startedAt: null,
      completedAt: null,
      durationMs: null,
      retryCount: 0,
      parentExecutionId: null,
      createdAt: new Date(),
    });
    (mockPrisma.execution.update as jest.Mock).mockResolvedValue({
      id: 'exec-2',
      status: 'cancelled',
      workflowId: 'wf-1',
      versionId: 'ver-1',
      organizationId: TEST_ORG,
      triggeredBy: 'api',
      input: {},
      output: {},
      startedAt: null,
      completedAt: new Date(),
      durationMs: null,
      retryCount: 0,
      parentExecutionId: null,
      createdAt: new Date(),
    });

    const res = await request(app)
      .post('/api/v2/executions/exec-2/cancel')
      .set('Authorization', `Bearer ${TEST_API_KEY}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');
  });

  it('returns 404 for unknown execution', async () => {
    (mockPrisma.execution.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v2/executions/no-such/cancel')
      .set('Authorization', `Bearer ${TEST_API_KEY}`);

    expect(res.status).toBe(404);
  });
});
