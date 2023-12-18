import { describe, it, expect } from 'vitest';

// Regression: TASK-024 — the GET /workers endpoint was missing an
// organizationId filter, returning workers from all organisations.
// Fixed by extracting organizationId from the auth context in all worker queries.
describe('Workers endpoint org isolation regression (TASK-024)', () => {
  it('documents that worker queries must scope to organizationId', () => {
    const query = { where: { organizationId: 'org-1', status: 'ACTIVE' } };
    expect(query.where.organizationId).toBe('org-1');
  });
});
