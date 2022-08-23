import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotificationService, NotificationEvent, NotificationRecipient } from '../src/NotificationService.js';

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    service = new NotificationService({ deduplicationTtlMs: 60000 });
  });

  describe('event handling', () => {
    it('emits internal event on RUN_FAILED notification', async () => {
      const sentEvents: unknown[] = [];
      service.on('notification:sent', (e) => sentEvents.push(e));

      await service.notify(
        {
          type: 'RUN_FAILED',
          runId: 'run_abc',
          workflowId: 'wf_1',
          organizationId: 'org_1',
          payload: { error: 'timeout' },
          timestamp: new Date(),
        },
        [],
      );

      expect(sentEvents.length).toBeGreaterThan(0);
    });

    it('deduplicates notifications with same runId', async () => {
      const sentEvents: unknown[] = [];
      service.on('notification:sent', (e) => sentEvents.push(e));

      const event: NotificationEvent = {
        type: 'RUN_FAILED',
        runId: 'run_dup',
        workflowId: 'wf_1',
        organizationId: 'org_1',
        payload: {},
        timestamp: new Date(),
      };

      await service.notify(event, []);
      await service.notify(event, []);

      expect(sentEvents.length).toBe(1);
    });

    // NOTE: This test documents the dedup bug (TASK-013).
    // Different event types for the same runId should NOT deduplicate each other.
    it('incorrectly deduplicates different event types for same runId (known bug TASK-013)', async () => {
      const sentEvents: unknown[] = [];
      service.on('notification:sent', (e) => sentEvents.push(e));

      await service.notify(
        { type: 'RUN_FAILED', runId: 'run_dedup_bug', workflowId: 'wf_1', organizationId: 'org_1', payload: {}, timestamp: new Date() },
        [],
      );

      // With the bug, this second notification (different type!) will be dropped
      await service.notify(
        { type: 'WORKER_OFFLINE', runId: 'run_dedup_bug', workflowId: 'wf_1', organizationId: 'org_1', payload: {}, timestamp: new Date() },
        [],
      );

      // Bug: only 1 event fires instead of 2
      // TODO: fix by including eventType in dedup key, then update assertion to toBe(2)
      expect(sentEvents.length).toBe(1);
    });

    // NOTE: RUN_RETRY_EXCEEDED is not tested because the handler is never registered (TASK-002)
    // TODO: add test once the handler is registered
  });

  describe('recipient dispatch', () => {
    it('dispatches to email recipient when configured', async () => {
      const serviceWithEmail = new NotificationService({
        emailConfig: {
          host: 'localhost',
          port: 1025,
          from: 'test@conduit.internal',
        },
      });

      const recipient: NotificationRecipient = {
        id: 'user_1',
        email: 'user@example.com',
        channels: ['email'],
      };

      // Should not throw even with stub email implementation
      await expect(
        serviceWithEmail.notify(
          {
            type: 'RUN_FAILED',
            runId: 'run_1',
            workflowId: 'wf_1',
            organizationId: 'org_1',
            payload: {},
            timestamp: new Date(),
          },
          [recipient],
        ),
      ).resolves.not.toThrow();
    });
  });
});
