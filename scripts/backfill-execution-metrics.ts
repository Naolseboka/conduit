#!/usr/bin/env ts-node
/**
 * Backfill durationMs for executions that completed before the field was added.
 * Run once after migrating to schema version that added durationMs.
 *
 * Usage:
 *   ts-node scripts/backfill-execution-metrics.ts [--dry-run] [--batch-size=100]
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const DRY_RUN = process.argv.includes('--dry-run');
const BATCH_SIZE_ARG = process.argv.find(a => a.startsWith('--batch-size='));
const BATCH_SIZE = BATCH_SIZE_ARG ? parseInt(BATCH_SIZE_ARG.split('=')[1], 10) : 100;

async function main() {
  console.log(`Starting execution metrics backfill (dry-run: ${DRY_RUN}, batch-size: ${BATCH_SIZE})`);

  let cursor: string | undefined;
  let totalProcessed = 0;
  let totalUpdated = 0;
  let hasMore = true;

  while (hasMore) {
    const executions = await prisma.execution.findMany({
      where: {
        status: { in: ['completed', 'failed'] },
        completedAt: { not: null },
        startedAt: { not: null },
        durationMs: null,
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: {
        id: true,
        startedAt: true,
        completedAt: true,
      },
      take: BATCH_SIZE,
      orderBy: { id: 'asc' },
    });

    if (executions.length === 0) {
      hasMore = false;
      break;
    }

    cursor = executions[executions.length - 1].id;
    totalProcessed += executions.length;

    const toUpdate = executions
      .filter(e => e.startedAt && e.completedAt)
      .map(e => ({
        id: e.id,
        durationMs: e.completedAt!.getTime() - e.startedAt!.getTime(),
      }));

    if (!DRY_RUN) {
      await Promise.all(
        toUpdate.map(({ id, durationMs }) =>
          prisma.execution.update({ where: { id }, data: { durationMs } })
        )
      );
    }

    totalUpdated += toUpdate.length;
    console.log(`Processed batch: ${executions.length} rows, ${toUpdate.length} updated. Total: ${totalProcessed}`);

    if (executions.length < BATCH_SIZE) {
      hasMore = false;
    }
  }

  console.log(`\nBackfill complete.`);
  console.log(`Total executions scanned: ${totalProcessed}`);
  console.log(`Total updated: ${totalUpdated}`);
  if (DRY_RUN) {
    console.log('(dry-run: no changes written to database)');
  }
}

main()
  .catch(err => {
    console.error('Backfill failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
