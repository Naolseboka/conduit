import { Workflow } from '../entities/Workflow';

function makeWorkflow(overrides: Partial<ConstructorParameters<typeof Workflow>[0]> = {}) {
  return new Workflow({
    id: 'wf-1',
    name: 'Test Workflow',
    organizationId: 'org-1',
    status: 'draft',
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  });
}

describe('Workflow', () => {
  describe('status transitions', () => {
    it('can activate a draft workflow', () => {
      const wf = makeWorkflow({ status: 'draft' });
      wf.activate();
      expect(wf.status).toBe('active');
    });

    it('can archive an active workflow', () => {
      const wf = makeWorkflow({ status: 'active' });
      wf.archive();
      expect(wf.status).toBe('archived');
    });

    it('can archive a draft workflow', () => {
      const wf = makeWorkflow({ status: 'draft' });
      wf.archive();
      expect(wf.status).toBe('archived');
    });

    it('throws when activating an archived workflow', () => {
      const wf = makeWorkflow({ status: 'archived' });
      expect(() => wf.activate()).toThrow('Cannot activate an archived workflow');
    });

    it('throws when reverting archived to draft', () => {
      const wf = makeWorkflow({ status: 'archived' });
      expect(() => wf.draft()).toThrow();
    });

    it('can revert active workflow to draft', () => {
      const wf = makeWorkflow({ status: 'active' });
      wf.draft();
      expect(wf.status).toBe('draft');
    });
  });

  describe('canExecute', () => {
    it('returns false when draft', () => {
      const wf = makeWorkflow({ status: 'draft' });
      expect(wf.canExecute()).toBe(false);
    });

    it('returns false when active but no version', () => {
      const wf = makeWorkflow({ status: 'active', currentVersionId: undefined });
      expect(wf.canExecute()).toBe(false);
    });

    it('returns true when active with version', () => {
      const wf = makeWorkflow({ status: 'active', currentVersionId: 'v-1' });
      expect(wf.canExecute()).toBe(true);
    });

    it('returns false when archived', () => {
      const wf = makeWorkflow({ status: 'archived', currentVersionId: 'v-1' });
      expect(wf.canExecute()).toBe(false);
    });
  });

  describe('publishVersion', () => {
    it('sets currentVersionId and marks workflow active', () => {
      const wf = makeWorkflow({ status: 'draft' });
      wf.publishVersion('ver-abc');
      expect(wf.currentVersionId).toBe('ver-abc');
      expect(wf.status).toBe('active');
    });

    it('updates updatedAt on publish', () => {
      const before = new Date('2024-01-01');
      const wf = makeWorkflow({ status: 'draft', updatedAt: before });
      wf.publishVersion('ver-1');
      expect(wf.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });
  });

  describe('helpers', () => {
    it('isDraft returns true for draft', () => {
      expect(makeWorkflow({ status: 'draft' }).isDraft()).toBe(true);
    });

    it('isActive returns true for active', () => {
      expect(makeWorkflow({ status: 'active' }).isActive()).toBe(true);
    });

    it('isArchived returns true for archived', () => {
      expect(makeWorkflow({ status: 'archived' }).isArchived()).toBe(true);
    });
  });
});
