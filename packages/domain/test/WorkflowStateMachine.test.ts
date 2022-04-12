import { describe, it, expect, beforeEach } from 'vitest';
import { WorkflowStateMachine } from '../src/workflow/WorkflowStateMachine.js';
import { ValidationError } from '@conduit/shared';

describe('WorkflowStateMachine', () => {
  let sm: WorkflowStateMachine;

  beforeEach(() => {
    sm = new WorkflowStateMachine();
  });

  describe('workflow transitions', () => {
    it('allows DRAFT → ACTIVE', () => {
      expect(sm.canTransitionWorkflow('DRAFT', 'ACTIVE')).toBe(true);
    });

    it('allows ACTIVE → PAUSED', () => {
      expect(sm.canTransitionWorkflow('ACTIVE', 'PAUSED')).toBe(true);
    });

    it('allows ACTIVE → DEPRECATED', () => {
      expect(sm.canTransitionWorkflow('ACTIVE', 'DEPRECATED')).toBe(true);
    });

    it('allows PAUSED → ACTIVE', () => {
      expect(sm.canTransitionWorkflow('PAUSED', 'ACTIVE')).toBe(true);
    });

    it('rejects DRAFT → PAUSED', () => {
      expect(sm.canTransitionWorkflow('DRAFT', 'PAUSED')).toBe(false);
    });

    it('rejects DEPRECATED → ACTIVE', () => {
      expect(sm.canTransitionWorkflow('DEPRECATED', 'ACTIVE')).toBe(false);
    });

    it('throws on invalid transition', () => {
      expect(() => sm.transitionWorkflow('DEPRECATED', 'ACTIVE')).toThrow(ValidationError);
    });

    it('returns valid transitions from ACTIVE', () => {
      const transitions = sm.getValidWorkflowTransitions('ACTIVE');
      expect(transitions).toContain('PAUSED');
      expect(transitions).toContain('DEPRECATED');
      expect(transitions).not.toContain('DRAFT');
    });
  });

  describe('run transitions', () => {
    it('allows PENDING → RUNNING', () => {
      expect(sm.canTransitionRun('PENDING', 'RUNNING')).toBe(true);
    });

    it('allows RUNNING → COMPLETED', () => {
      expect(sm.canTransitionRun('RUNNING', 'COMPLETED')).toBe(true);
    });

    it('allows RUNNING → FAILED', () => {
      expect(sm.canTransitionRun('RUNNING', 'FAILED')).toBe(true);
    });

    it('allows RUNNING → CANCELLED', () => {
      expect(sm.canTransitionRun('RUNNING', 'CANCELLED')).toBe(true);
    });

    it('allows PENDING → CANCELLED', () => {
      expect(sm.canTransitionRun('PENDING', 'CANCELLED')).toBe(true);
    });

    // NOTE: This test documents the known bug — FAILED → RUNNING should be rejected
    it('allows FAILED → RUNNING (known bug TASK-012)', () => {
      expect(sm.canTransitionRun('FAILED', 'RUNNING')).toBe(true);
    });

    it('rejects COMPLETED → RUNNING', () => {
      expect(sm.canTransitionRun('COMPLETED', 'RUNNING')).toBe(false);
    });

    it('rejects CANCELLED → RUNNING', () => {
      expect(sm.canTransitionRun('CANCELLED', 'RUNNING')).toBe(false);
    });

    it('identifies terminal statuses', () => {
      expect(sm.isTerminalRunStatus('COMPLETED')).toBe(true);
      expect(sm.isTerminalRunStatus('CANCELLED')).toBe(true);
      expect(sm.isTerminalRunStatus('FAILED')).toBe(false);
      expect(sm.isTerminalRunStatus('RUNNING')).toBe(false);
    });

    // TODO: add edge case tests for concurrent state transition attempts
  });
});
