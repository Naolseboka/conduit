import { Execution } from '../entities/Execution';

function makeExecution(overrides: Partial<ConstructorParameters<typeof Execution>[0]> = {}) {
  return new Execution({
    id: 'exec-1',
    workflowId: 'wf-1',
    versionId: 'ver-1',
    status: 'pending',
    triggeredBy: 'api',
    input: { foo: 'bar' },
    retryCount: 0,
    organizationId: 'org-1',
    createdAt: new Date('2024-03-01'),
    ...overrides,
  });
}

describe('Execution', () => {
  describe('lifecycle', () => {
    it('starts in pending state', () => {
      const exec = makeExecution();
      expect(exec.status.getValue()).toBe('pending');
    });

    it('transitions to running on start()', () => {
      const exec = makeExecution();
      exec.start();
      expect(exec.status.getValue()).toBe('running');
      expect(exec.startedAt).toBeInstanceOf(Date);
    });

    it('transitions to completed and records durationMs', () => {
      const exec = makeExecution();
      exec.start();
      exec.complete({ result: 'ok' });
      expect(exec.status.getValue()).toBe('completed');
      expect(exec.completedAt).toBeInstanceOf(Date);
      expect(exec.output).toEqual({ result: 'ok' });
      expect(exec.durationMs).toBeGreaterThanOrEqual(0);
    });

    it('transitions to failed', () => {
      const exec = makeExecution();
      exec.start();
      exec.fail('Something went wrong');
      expect(exec.status.getValue()).toBe('failed');
      expect(exec.output).toEqual({ error: 'Something went wrong' });
    });

    it('can be cancelled from pending', () => {
      const exec = makeExecution();
      exec.cancel();
      expect(exec.status.getValue()).toBe('cancelled');
    });

    it('can be cancelled from running', () => {
      const exec = makeExecution();
      exec.start();
      exec.cancel();
      expect(exec.status.getValue()).toBe('cancelled');
    });

    it('increments retryCount', () => {
      const exec = makeExecution({ retryCount: 2 });
      exec.incrementRetryCount();
      expect(exec.retryCount).toBe(3);
    });
  });

  describe('isComplete', () => {
    it('returns false for pending', () => {
      expect(makeExecution().isComplete()).toBe(false);
    });

    it('returns true for completed', () => {
      const e = makeExecution({ status: 'completed' });
      expect(e.isComplete()).toBe(true);
    });

    it('returns true for failed', () => {
      const e = makeExecution({ status: 'failed' });
      expect(e.isComplete()).toBe(true);
    });

    it('returns true for cancelled', () => {
      const e = makeExecution({ status: 'cancelled' });
      expect(e.isComplete()).toBe(true);
    });
  });

  describe('invalid transitions', () => {
    it('throws when trying to start a completed execution', () => {
      const e = makeExecution({ status: 'completed' });
      expect(() => e.start()).toThrow();
    });

    it('throws when cancelling a completed execution', () => {
      const e = makeExecution({ status: 'completed' });
      expect(() => e.cancel()).toThrow();
    });
  });
});
