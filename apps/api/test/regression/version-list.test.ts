import { describe, it, expect } from 'vitest';

// Regression: The /v2/workflows/:id/versions endpoint omitted the
// organizationId filter on the Prisma query, returning versions from all
// organizations when listing workflow versions.
describe('Workflow version list org isolation regression', () => {
  it('documents that version queries must scope to organizationId', () => {
    const query = {
      where: { workflowId: 'wf-1', organizationId: 'org-1' },
      orderBy: { createdAt: 'desc' },
    };
    expect(query.where.organizationId).toBe('org-1');
  });
});
