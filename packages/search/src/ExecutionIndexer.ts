import { SearchIndex, SearchDocument } from './SearchIndex';

export interface ExecutionSearchRecord {
  id: string;
  workflowId: string;
  status: string;
  triggeredBy: string;
  organizationId: string;
  createdAt: Date;
  inputKeys?: string[];
}

export class ExecutionIndexer {
  constructor(private readonly index: SearchIndex) {}

  /**
   * Indexes an execution for search.
   *
   * BUG-9: Does NOT check whether the parent workflow is archived.
   * Executions from archived workflows remain indexed, creating orphaned results
   * when WorkflowIndexer has removed the parent workflow from the index.
   */
  indexExecution(execution: ExecutionSearchRecord): void {
    // BUG-9: should check if parent workflow is archived and skip indexing if so
    const doc: SearchDocument = {
      id: `exec-${execution.id}`,
      resourceType: 'execution',
      resourceId: execution.id,
      content: [
        execution.id,
        execution.workflowId,
        execution.status,
        execution.triggeredBy,
        ...(execution.inputKeys ?? []),
      ].join(' '),
      orgId: execution.organizationId,
      tags: [execution.status, execution.triggeredBy, 'execution'],
      updatedAt: execution.createdAt,
    };

    this.index.upsert(doc);
  }

  bulkIndex(executions: ExecutionSearchRecord[]): void {
    for (const exec of executions) {
      this.indexExecution(exec);
    }
  }

  removeByWorkflow(workflowId: string, orgId: string): void {
    // Removes executions for a given workflow from the index.
    // This method exists but is never called when a workflow is archived
    // (WorkflowIndexer only removes the workflow doc, not execution docs).
    const execDocs = this.index.search({
      query: workflowId,
      orgId,
      resourceTypes: ['execution'],
      limit: 1000,
    });
    for (const doc of execDocs.documents) {
      this.index.remove('execution', doc.resourceId, orgId);
    }
  }
}
