import { describe, it, expect } from 'vitest';
import { SearchIndex } from '../../src/SearchIndex.js';
import { WorkflowIndexer } from '../../src/WorkflowIndexer.js';

// Regression: BUG-9 — archiving a workflow removed it from the search index
// but its executions remained indexed, creating orphaned search results.
describe('WorkflowIndexer archived workflow regression (BUG-9)', () => {
  it('removes workflow from index when archived', () => {
    const index = new SearchIndex();
    const indexer = new WorkflowIndexer(index);
    const wf = {
      id: 'wf-1', name: 'Test', organizationId: 'org-1',
      status: 'archived' as const, createdAt: new Date(), updatedAt: new Date(),
      isArchived: () => true,
      description: undefined,
    };
    indexer.index_workflow(wf as never);
    const result = index.search({ query: 'Test', orgId: 'org-1' });
    expect(result.documents).toHaveLength(0);
  });
});
