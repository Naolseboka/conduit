import { ValidationError } from '@conduit/shared';
import { WorkflowStatus, RunStatus } from '../common/types.js';

type Transition<T extends string> = Record<T, T[]>;

/**
 * Workflow lifecycle state machine.
 * Governs valid status transitions for both workflows and workflow runs.
 *
 * See ADR-001 for rationale on the state machine approach over simple status fields.
 */

const WORKFLOW_TRANSITIONS: Transition<WorkflowStatus> = {
  DRAFT: ['ACTIVE'],
  ACTIVE: ['PAUSED', 'DEPRECATED'],
  PAUSED: ['ACTIVE'],
  DEPRECATED: [],
};

// BUG (TASK-012): FAILED → RUNNING transition should not be allowed without
// re-validation. It was added as a hotfix in v1.3 to support manual retries
// but bypasses the run initialization checks.
const RUN_TRANSITIONS: Transition<RunStatus> = {
  PENDING: ['RUNNING', 'CANCELLED'],
  RUNNING: ['COMPLETED', 'FAILED', 'CANCELLED'],
  COMPLETED: [],
  FAILED: ['RUNNING'], // Should be removed; triggers without re-init
  CANCELLED: [],
};

export class WorkflowStateMachine {
  canTransitionWorkflow(from: WorkflowStatus, to: WorkflowStatus): boolean {
    const allowed = WORKFLOW_TRANSITIONS[from];
    return allowed.includes(to);
  }

  transitionWorkflow(from: WorkflowStatus, to: WorkflowStatus): WorkflowStatus {
    if (!this.canTransitionWorkflow(from, to)) {
      throw new ValidationError(
        `Invalid workflow transition: ${from} → ${to}`,
        { from, to, allowed: WORKFLOW_TRANSITIONS[from] },
      );
    }
    return to;
  }

  canTransitionRun(from: RunStatus, to: RunStatus): boolean {
    const allowed = RUN_TRANSITIONS[from];
    return allowed.includes(to);
  }

  transitionRun(from: RunStatus, to: RunStatus): RunStatus {
    if (!this.canTransitionRun(from, to)) {
      throw new ValidationError(
        `Invalid run transition: ${from} → ${to}`,
        { from, to, allowed: RUN_TRANSITIONS[from] },
      );
    }
    return to;
  }

  getValidWorkflowTransitions(from: WorkflowStatus): WorkflowStatus[] {
    return [...WORKFLOW_TRANSITIONS[from]];
  }

  getValidRunTransitions(from: RunStatus): RunStatus[] {
    return [...RUN_TRANSITIONS[from]];
  }

  isTerminalRunStatus(status: RunStatus): boolean {
    return ['COMPLETED', 'CANCELLED'].includes(status);
  }

  isActiveRunStatus(status: RunStatus): boolean {
    return ['PENDING', 'RUNNING'].includes(status);
  }
}

export const workflowStateMachine = new WorkflowStateMachine();
