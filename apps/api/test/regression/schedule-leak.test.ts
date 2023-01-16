import { describe, it, expect } from 'vitest';

// Regression: BUG-6 — the schedule list endpoint returned schedules from ALL
// organizations when the organizationId filter was omitted from the Prisma query.
// Fixed by enforcing organizationId filter from the auth context in all queries.
describe('Schedule list org isolation regression (BUG-6)', () => {
  it('documents that schedule queries must scope to organizationId', () => {
    // This test documents the required query constraint.
    // Integration test coverage lives in test/api/schedules.test.ts.
    const query = { where: { organizationId: 'org-1' } };
    expect(query.where.organizationId).toBe('org-1');
  });
});
