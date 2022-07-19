import { SearchIndex, SearchDocument } from '../SearchIndex';
import { WorkflowIndexer } from '../WorkflowIndexer';
import { ExecutionIndexer } from '../ExecutionIndexer';
import { Workflow } from '@conduit/domain';

function makeDoc(overrides: Partial<SearchDocument> = {}): SearchDocument {
  return {
    id: `doc-${Math.random()}`,
    resourceType: 'workflow',
    resourceId: 'wf-1',
    content: 'data processing ETL pipeline',
    orgId: 'org-1',
    tags: ['active', 'workflow'],
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeWorkflow(overrides: Partial<ConstructorParameters<typeof Workflow>[0]> = {}) {
  return new Workflow({
    id: 'wf-1',
    name: 'ETL Pipeline',
    organizationId: 'org-1',
    status: 'active',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

describe('SearchIndex', () => {
  let index: SearchIndex;

  beforeEach(() => {
    index = new SearchIndex();
  });

  describe('upsert and search', () => {
    it('indexes and retrieves a document', () => {
      index.upsert(makeDoc({ content: 'daily report generation' }));
      const result = index.search({ query: 'daily report', orgId: 'org-1' });
      expect(result.total).toBe(1);
    });

    it('updates existing document on upsert', () => {
      index.upsert(makeDoc({ resourceId: 'wf-1', content: 'old content' }));
      index.upsert(makeDoc({ resourceId: 'wf-1', content: 'new content' }));
      const result = index.search({ query: 'new', orgId: 'org-1' });
      expect(result.total).toBe(1);
    });

    it('does not return documents from other orgs', () => {
      index.upsert(makeDoc({ orgId: 'org-2', content: 'secret data' }));
      const result = index.search({ query: 'secret', orgId: 'org-1' });
      expect(result.total).toBe(0);
    });

    it('filters by resource type', () => {
      index.upsert(makeDoc({ resourceType: 'workflow', content: 'workflow doc' }));
      index.upsert(makeDoc({ resourceType: 'execution', resourceId: 'exec-1', content: 'execution doc', id: 'doc-2' }));
      const result = index.search({ query: 'doc', orgId: 'org-1', resourceTypes: ['workflow'] });
      expect(result.total).toBe(1);
      expect(result.documents[0].resourceType).toBe('workflow');
    });
  });

  describe('remove', () => {
    it('removes a document by type, id, and org', () => {
      index.upsert(makeDoc({ resourceId: 'wf-to-remove' }));
      index.remove('workflow', 'wf-to-remove', 'org-1');
      const result = index.search({ query: 'data', orgId: 'org-1' });
      expect(result.total).toBe(0);
    });
  });
});

describe('BUG-9: Orphaned search results', () => {
  it('executions remain indexed after workflow is archived', () => {
    const searchIndex = new SearchIndex();
    const wfIndexer = new WorkflowIndexer(searchIndex);
    const execIndexer = new ExecutionIndexer(searchIndex);

    const workflow = makeWorkflow({ status: 'active', id: 'wf-archive' });
    wfIndexer.index_workflow(workflow);
    execIndexer.indexExecution({
      id: 'exec-orphan',
      workflowId: 'wf-archive',
      status: 'completed',
      triggeredBy: 'schedule',
      organizationId: 'org-1',
      createdAt: new Date(),
    });

    // Archive the workflow
    workflow.archive();
    wfIndexer.index_workflow(workflow); // removes workflow from index

    // Workflow is gone from search
    const wfResult = searchIndex.search({ query: 'wf-archive', orgId: 'org-1', resourceTypes: ['workflow'] });
    expect(wfResult.total).toBe(0);

    // BUG-9: execution still indexed
    const execResult = searchIndex.search({ query: 'wf-archive', orgId: 'org-1', resourceTypes: ['execution'] });
    expect(execResult.total).toBe(1); // orphaned result
  });
});
