import { describe, it, expect } from 'vitest';
import { workflowStateMachine } from '../../src/workflow/WorkflowStateMachine.js';

// Regression: WorkflowStateMachine allowed ACTIVE → ACTIVE transition without
// error. This caused duplicate activation events and stale cache entries.
describe('WorkflowStateMachine ACTIVE-to-ACTIVE regression', () => {
  it('rejects ACTIVE to ACTIVE transition', () => {
    expect(() => workflowStateMachine.transitionWorkflow('ACTIVE', 'ACTIVE'))
      .toThrow();
  });

  it('allows ACTIVE to DEPRECATED transition', () => {
    expect(() => workflowStateMachine.transitionWorkflow('ACTIVE', 'DEPRECATED'))
      .not.toThrow();
  });
});
