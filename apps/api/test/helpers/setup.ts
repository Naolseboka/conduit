import { PrismaClient } from '@prisma/client';
import { generateApiKey, hashApiKey } from '@conduit/shared';

export const testPrisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? 'postgresql://conduit:conduit_secret@localhost:5432/conduit_test',
    },
  },
});

export const TEST_ORG_ID = 'test-org-001';
export const TEST_RAW_API_KEY = generateApiKey();
export const TEST_API_KEY_HASH = hashApiKey(TEST_RAW_API_KEY);

export async function setupTestOrg(): Promise<void> {
  await testPrisma.organization.upsert({
    where: { slug: 'test-org' },
    update: {},
    create: {
      id: TEST_ORG_ID,
      name: 'Test Organization',
      slug: 'test-org',
      plan: 'free',
    },
  });

  await testPrisma.apiKey.upsert({
    where: { hashedKey: TEST_API_KEY_HASH },
    update: {},
    create: {
      orgId: TEST_ORG_ID,
      hashedKey: TEST_API_KEY_HASH,
      name: 'Test API Key',
    },
  });
}

export async function cleanupTestOrg(): Promise<void> {
  await testPrisma.organization.delete({ where: { id: TEST_ORG_ID } }).catch(() => {});
}

export async function teardown(): Promise<void> {
  await testPrisma.$disconnect();
}
