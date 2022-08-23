import { NotificationRouter, NotificationRule, NotificationEvent } from '../NotificationRouter';

function makeRule(overrides: Partial<NotificationRule> = {}): NotificationRule {
  return {
    id: 'rule-1',
    orgId: 'org-1',
    eventType: 'execution.failed',
    channel: 'webhook',
    config: { url: 'https://hooks.example.com/test' },
    isActive: true,
    ...overrides,
  };
}

function makeEvent(overrides: Partial<NotificationEvent> = {}): NotificationEvent {
  return {
    type: 'execution.failed',
    organizationId: 'org-1',
    workflowId: 'wf-1',
    executionId: 'exec-1',
    payload: { error: 'oops' },
    timestamp: new Date(),
    ...overrides,
  };
}

describe('NotificationRouter', () => {
  let router: NotificationRouter;

  beforeEach(() => {
    router = new NotificationRouter();
  });

  describe('matchRules', () => {
    it('matches on org + event type', () => {
      router.loadRules([makeRule()]);
      const matches = router.matchRules(makeEvent());
      expect(matches).toHaveLength(1);
    });

    it('does not match rules for different org', () => {
      router.loadRules([makeRule({ orgId: 'org-2' })]);
      const matches = router.matchRules(makeEvent({ organizationId: 'org-1' }));
      expect(matches).toHaveLength(0);
    });

    it('does not match inactive rules', () => {
      router.loadRules([makeRule({ isActive: false })]);
      const matches = router.matchRules(makeEvent());
      expect(matches).toHaveLength(0);
    });

    it('does not match different event type', () => {
      router.loadRules([makeRule({ eventType: 'execution.completed' })]);
      const matches = router.matchRules(makeEvent({ type: 'execution.failed' }));
      expect(matches).toHaveLength(0);
    });

    it('matches workflow-scoped rule when workflowId matches', () => {
      router.loadRules([makeRule({ workflowId: 'wf-1' })]);
      const matches = router.matchRules(makeEvent({ workflowId: 'wf-1' }));
      expect(matches).toHaveLength(1);
    });

    it('does not match workflow-scoped rule when workflowId differs', () => {
      router.loadRules([makeRule({ workflowId: 'wf-1' })]);
      const matches = router.matchRules(makeEvent({ workflowId: 'wf-2' }));
      expect(matches).toHaveLength(0);
    });

    it('matches multiple rules for the same event', () => {
      router.loadRules([
        makeRule({ id: 'rule-1', channel: 'webhook' }),
        makeRule({ id: 'rule-2', channel: 'slack' }),
      ]);
      const matches = router.matchRules(makeEvent());
      expect(matches).toHaveLength(2);
    });
  });

  describe('groupByChannel', () => {
    it('groups rules by channel', () => {
      const rules = [
        makeRule({ id: '1', channel: 'webhook' }),
        makeRule({ id: '2', channel: 'webhook' }),
        makeRule({ id: '3', channel: 'slack' }),
      ];
      const grouped = router.groupByChannel(rules);
      expect(grouped.get('webhook')).toHaveLength(2);
      expect(grouped.get('slack')).toHaveLength(1);
    });
  });
});
