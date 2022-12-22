import { describe, it, expect } from 'vitest';
import { AuditLogger } from '../../src/AuditLogger.js';

// Regression: BUG-10 — bulkLog assigned the same Date.now() timestamp to all
// events, making ordering within a bulk operation ambiguous.
describe('AuditLogger bulk timestamps regression (BUG-10)', () => {
  it('returns events with same timestamp in bulk (documents the known bug)', async () => {
    const stored: unknown[] = [];
    const repo = {
      log: async (e: unknown) => { stored.push(e); return e as never; },
      bulkLog: async (es: unknown[]) => { stored.push(...es); return es as never; },
      find: async () => ({ data: [], meta: {} as never }),
      findByResource: async () => [],
      deleteOlderThan: async () => 0,
    };
    const logger = new AuditLogger(repo);
    const events = await logger.bulkLog([
      { orgId: 'o', actorId: 'a', action: 'workflow.created' as const, resourceType: 'workflow' as const, resourceId: 'r1' },
      { orgId: 'o', actorId: 'a', action: 'workflow.created' as const, resourceType: 'workflow' as const, resourceId: 'r2' },
    ]);
    // BUG-10: both events share the same createdAt ms
    expect(events[0].createdAt.getTime()).toBe(events[1].createdAt.getTime());
  });
});
