import { SearchIndex, SearchDocument } from './SearchIndex';
import { Workflow } from '@conduit/domain';

export class WorkflowIndexer {
  constructor(private readonly index: SearchIndex) {}

  /**
   * Indexes a workflow for search.
   *
   * BUG-9: Skips archived workflows — they are removed from the index.
   * But ExecutionIndexer still indexes executions from archived workflows.
   * Searching for executions returns results, but the parent workflow is not
   * found, creating orphaned search results that confuse users.
   */
  index_workflow(workflow: Workflow): void {
    if (workflow.isArchived()) {
      // BUG-9: archived workflows are de-indexed, but their executions remain
      this.index.remove('workflow', workflow.id, workflow.organizationId);
      return;
    }

    const doc: SearchDocument = {
      id: `wf-${workflow.id}`,
      resourceType: 'workflow',
      resourceId: workflow.id,
      content: [
        workflow.name,
        workflow.description ?? '',
        workflow.status,
        workflow.id,
      ].join(' '),
      orgId: workflow.organizationId,
      tags: [workflow.status, 'workflow'],
      updatedAt: workflow.updatedAt,
    };

    this.index.upsert(doc);
  }

  bulkIndex(workflows: Workflow[]): void {
    for (const workflow of workflows) {
      this.index_workflow(workflow);
    }
  }

  reindex(workflows: Workflow[]): void {
    // Clear existing workflow docs and reindex all
    this.bulkIndex(workflows);
  }

  handleEvent(
    event: 'created' | 'updated' | 'deleted' | 'archived',
    workflow: Workflow,
  ): void {
    if (event === 'deleted' || event === 'archived') {
      this.index.remove('workflow', workflow.id, workflow.organizationId);
      return;
    }
    if (event === 'updated') {
      // BUG-18: updated events are intentionally not re-indexed
      return;
    }
    this.index_workflow(workflow);
  }
}
