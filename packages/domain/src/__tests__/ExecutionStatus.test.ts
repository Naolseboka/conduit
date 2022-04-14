import { ExecutionStatus } from '../value-objects/ExecutionStatus';
import { InvalidStatusTransitionError } from '../errors/DomainError';

describe('ExecutionStatus', () => {
  describe('transitions', () => {
    it('pending -> running', () => {
      const s = ExecutionStatus.pending();
      const next = s.transitionTo('running');
      expect(next.getValue()).toBe('running');
    });

    it('pending -> cancelled', () => {
      const s = ExecutionStatus.pending();
      const next = s.transitionTo('cancelled');
      expect(next.getValue()).toBe('cancelled');
    });

    it('running -> completed', () => {
      const s = ExecutionStatus.running();
      expect(s.transitionTo('completed').getValue()).toBe('completed');
    });

    it('running -> failed', () => {
      const s = ExecutionStatus.running();
      expect(s.transitionTo('failed').getValue()).toBe('failed');
    });

    it('running -> cancelled', () => {
      const s = ExecutionStatus.running();
      expect(s.transitionTo('cancelled').getValue()).toBe('cancelled');
    });

    it('failed -> pending (retry)', () => {
      const s = ExecutionStatus.failed();
      expect(s.transitionTo('pending').getValue()).toBe('pending');
    });

    it('throws on invalid transition: completed -> running', () => {
      const s = ExecutionStatus.completed();
      expect(() => s.transitionTo('running')).toThrow(InvalidStatusTransitionError);
    });

    it('throws on invalid transition: cancelled -> pending', () => {
      const s = ExecutionStatus.cancelled();
      expect(() => s.transitionTo('pending')).toThrow(InvalidStatusTransitionError);
    });

    it('throws on invalid transition: pending -> completed', () => {
      const s = ExecutionStatus.pending();
      expect(() => s.transitionTo('completed')).toThrow(InvalidStatusTransitionError);
    });
  });

  describe('isTerminal', () => {
    it('completed is terminal', () => expect(ExecutionStatus.completed().isTerminal()).toBe(true));
    it('failed is terminal', () => expect(ExecutionStatus.failed().isTerminal()).toBe(true));
    it('cancelled is terminal', () => expect(ExecutionStatus.cancelled().isTerminal()).toBe(true));
    it('pending is not terminal', () => expect(ExecutionStatus.pending().isTerminal()).toBe(false));
    it('running is not terminal', () => expect(ExecutionStatus.running().isTerminal()).toBe(false));
  });

  describe('isActive', () => {
    it('pending is active', () => expect(ExecutionStatus.pending().isActive()).toBe(true));
    it('running is active', () => expect(ExecutionStatus.running().isActive()).toBe(true));
    it('completed is not active', () => expect(ExecutionStatus.completed().isActive()).toBe(false));
  });

  describe('of', () => {
    it('creates from string', () => {
      expect(ExecutionStatus.of('running').getValue()).toBe('running');
    });

    it('throws on invalid string', () => {
      expect(() => ExecutionStatus.of('bogus')).toThrow();
    });
  });

  describe('equals', () => {
    it('same status values are equal', () => {
      expect(ExecutionStatus.running().equals(ExecutionStatus.running())).toBe(true);
    });

    it('different status values are not equal', () => {
      expect(ExecutionStatus.running().equals(ExecutionStatus.failed())).toBe(false);
    });
  });
});
