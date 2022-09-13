import request from 'supertest';
import { createApp } from '../../src/app';

// Mock prisma to avoid real DB connections in unit tests
jest.mock('../../src/db/prisma', () => ({
  __esModule: true,
  default: {
    workflow: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    workflowVersion: {
      create: jest.fn(),
    },
    apiKey: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    execution: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    schedule: {
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    job: {
      findMany: jest.fn(),
    },
    worker: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
  },
}));

import prisma from '../../src/db/prisma';

const mockPrisma = prisma as jest.Mocked<typeof prisma>;

const TEST_ORG = 'org-test-123';
const TEST_API_KEY = 'cdt_testkey123456789012345678901234';
const TEST_API_KEY_HASH = require('@conduit/shared').hashApiKey(TEST_API_KEY);

function setupAuthMock() {
  (mockPrisma.apiKey.findUnique as jest.Mock).mockResolvedValue({
    id: 'key-1',
    orgId: TEST_ORG,
    isRevoked: false,
    expiresAt: null,
  });
  (mockPrisma.apiKey.update as jest.Mock).mockResolvedValue({});
}

describe('GET /api/v2/workflows', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(prisma as any);
    jest.clearAllMocks();
    setupAuthMock();
  });

  it('returns 401 without API key', async () => {
    const res = await request(app).get('/api/v2/workflows');
    expect(res.status).toBe(401);
  });

  it('returns 200 with valid API key', async () => {
    (mockPrisma.$transaction as jest.Mock).mockResolvedValue([
      [],
      0,
    ]);

    const res = await request(app)
      .get('/api/v2/workflows')
      .set('Authorization', `Bearer ${TEST_API_KEY}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('meta');
  });

  it('filters by status', async () => {
    (mockPrisma.$transaction as jest.Mock).mockResolvedValue([[], 0]);

    await request(app)
      .get('/api/v2/workflows?status=active')
      .set('Authorization', `Bearer ${TEST_API_KEY}`);

    const txCall = (mockPrisma.$transaction as jest.Mock).mock.calls[0];
    expect(txCall).toBeDefined();
  });
});

describe('GET /api/v2/workflows/:id', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(prisma as any);
    jest.clearAllMocks();
    setupAuthMock();
  });

  it('returns 404 for non-existent workflow', async () => {
    (mockPrisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

    const res = await request(app)
      .get('/api/v2/workflows/non-existent')
      .set('Authorization', `Bearer ${TEST_API_KEY}`);

    expect(res.status).toBe(404);
  });

  it('returns 404 for workflow in different org', async () => {
    (mockPrisma.workflow.findUnique as jest.Mock).mockResolvedValue({
      id: 'wf-1',
      name: 'Workflow',
      organizationId: 'other-org',
      description: null,
      status: 'active',
      currentVersionId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app)
      .get('/api/v2/workflows/wf-1')
      .set('Authorization', `Bearer ${TEST_API_KEY}`);

    expect(res.status).toBe(404);
  });

  it('returns workflow data for valid request', async () => {
    (mockPrisma.workflow.findUnique as jest.Mock).mockResolvedValue({
      id: 'wf-1',
      name: 'My Workflow',
      organizationId: TEST_ORG,
      description: 'Test',
      status: 'active',
      currentVersionId: 'ver-1',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date('2024-01-01'),
    });

    const res = await request(app)
      .get('/api/v2/workflows/wf-1')
      .set('Authorization', `Bearer ${TEST_API_KEY}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe('wf-1');
    expect(res.body.name).toBe('My Workflow');
  });
});

describe('POST /api/v2/workflows', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(prisma as any);
    jest.clearAllMocks();
    setupAuthMock();
  });

  it('creates a new workflow', async () => {
    const mockRow = {
      id: 'wf-new',
      name: 'New Pipeline',
      organizationId: TEST_ORG,
      description: null,
      status: 'draft',
      currentVersionId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    (mockPrisma.workflow.create as jest.Mock).mockResolvedValue(mockRow);

    const res = await request(app)
      .post('/api/v2/workflows')
      .set('Authorization', `Bearer ${TEST_API_KEY}`)
      .send({ name: 'New Pipeline' });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('New Pipeline');
    expect(res.body.status).toBe('draft');
  });

  it('returns 400 for missing name', async () => {
    const res = await request(app)
      .post('/api/v2/workflows')
      .set('Authorization', `Bearer ${TEST_API_KEY}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});

describe('DELETE /api/v2/workflows/:id', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(prisma as any);
    jest.clearAllMocks();
    setupAuthMock();
  });

  it('deletes workflow and returns 204', async () => {
    (mockPrisma.workflow.findUnique as jest.Mock).mockResolvedValue({
      id: 'wf-del',
      name: 'To Delete',
      organizationId: TEST_ORG,
      description: null,
      status: 'draft',
      currentVersionId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    (mockPrisma.workflow.delete as jest.Mock).mockResolvedValue({});

    const res = await request(app)
      .delete('/api/v2/workflows/wf-del')
      .set('Authorization', `Bearer ${TEST_API_KEY}`);

    expect(res.status).toBe(204);
  });
});

describe('GET /health', () => {
  it('returns 200 without auth', async () => {
    const app = createApp(prisma as any);
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
