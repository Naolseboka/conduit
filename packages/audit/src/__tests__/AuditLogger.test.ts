import { AuditLogger } from '../AuditLogger';
import { IAuditRepository, AuditLogEntry } from '@conduit/repositories';

const mockRepo: jest.Mocked<IAuditRepository> = {
  log: jest.fn(),
  bulkLog: jest.fn(),
  find: jest.fn(),
  findByResource: jest.fn(),
  deleteOlderThan: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockRepo.log.mockResolvedValue({ id: 'audit-1', orgId: 'org-1', actorId: 'user-1', action: 'workflow.created', resourceType: 'workflow', resourceId: 'wf-1', payload: {}, createdAt: new Date() });
  mockRepo.bulkLog.mockResolvedValue([]);
});

describe('AuditLogger', () => {
  let logger: AuditLogger;

  beforeEach(() => {
    logger = new AuditLogger(mockRepo);
  });

  describe('log', () => {
    it('logs a single event to the repository', async () => {
      const event = await logger.log({
        orgId: 'org-1',
        actorId: 'user-1',
        action: 'workflow.created',
        resourceType: 'workflow',
        resourceId: 'wf-1',
      });

      expect(mockRepo.log).toHaveBeenCalledTimes(1);
      expect(event.id).toBeDefined();
      expect(event.createdAt).toBeInstanceOf(Date);
    });

    it('includes before/after in payload', async () => {
      await logger.log({
        orgId: 'org-1',
        actorId: 'user-1',
        action: 'workflow.updated',
        resourceType: 'workflow',
        resourceId: 'wf-1',
        before: { status: 'draft' },
        after: { status: 'active' },
      });

      const callArg = mockRepo.log.mock.calls[0][0];
      expect(callArg.payload).toMatchObject({
        before: { status: 'draft' },
        after: { status: 'active' },
      });
    });
  });

  describe('bulkLog — BUG-10', () => {
    it('emits one audit event per item', async () => {
      const events = [
        { orgId: 'org-1', actorId: 'user-1', action: 'workflow.created' as const, resourceType: 'workflow' as const, resourceId: 'wf-1' },
        { orgId: 'org-1', actorId: 'user-1', action: 'workflow.created' as const, resourceType: 'workflow' as const, resourceId: 'wf-2' },
        { orgId: 'org-1', actorId: 'user-1', action: 'workflow.created' as const, resourceType: 'workflow' as const, resourceId: 'wf-3' },
      ];

      const result = await logger.bulkLog(events);
      expect(result).toHaveLength(3);
      expect(mockRepo.bulkLog).toHaveBeenCalledWith(expect.arrayContaining([
        expect.objectContaining({ resourceId: 'wf-1' }),
        expect.objectContaining({ resourceId: 'wf-2' }),
      ]));
    });

    it('BUG-10: all bulk events share the same createdAt ms timestamp', async () => {
      const events = [
        { orgId: 'org-1', actorId: 'user-1', action: 'workflow.created' as const, resourceType: 'workflow' as const, resourceId: 'wf-1' },
        { orgId: 'org-1', actorId: 'user-1', action: 'workflow.created' as const, resourceType: 'workflow' as const, resourceId: 'wf-2' },
      ];

      const result = await logger.bulkLog(events);
      // BUG-10: all events get the same timestamp — ordering is ambiguous
      expect(result[0].createdAt.getTime()).toBe(result[1].createdAt.getTime());
    });
  });
});
