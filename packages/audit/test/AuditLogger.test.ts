import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuditLogger, AuditStore } from '../src/AuditLogger.js';
import { AuditEvent } from '../src/AuditEvent.js';

function makeMockStore(): AuditStore {
  return {
    save: vi.fn().mockResolvedValue('audit_123'),
    findByOrg: vi.fn().mockResolvedValue({ events: [], total: 0 }),
  };
}

describe('AuditLogger', () => {
  let store: AuditStore;
  let logger: AuditLogger;

  beforeEach(() => {
    store = makeMockStore();
    logger = new AuditLogger({ store });
  });

  it('persists an audit event', async () => {
    await logger.logWorkflowCreated('wf_1', 'user_1', 'org_1');
    expect(store.save).toHaveBeenCalledOnce();
  });

  it('emits event:persisted after save', async () => {
    const events: unknown[] = [];
    logger.on('event:persisted', (e) => events.push(e));
    await logger.logRunStarted('run_1', 'wf_1', 'org_1');
    expect(events).toHaveLength(1);
  });

  it('handles store errors gracefully', async () => {
    (store.save as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('DB down'));

    const errors: unknown[] = [];
    logger.on('event:error', (e) => errors.push(e));

    await logger.logRunFailed('run_1', 'timeout', 'org_1');
    expect(errors).toHaveLength(1);
  });

  it('batches events in async mode', async () => {
    const batchLogger = new AuditLogger({ store, asyncFlush: true, batchSize: 3 });

    await batchLogger.log({ type: 'RUN_STARTED', resourceType: 'run', resourceId: 'r1', userId: null, organizationId: 'org_1', metadata: {} });
    await batchLogger.log({ type: 'RUN_COMPLETED', resourceType: 'run', resourceId: 'r2', userId: null, organizationId: 'org_1', metadata: {} });

    // Not yet flushed
    expect(store.save).not.toHaveBeenCalled();

    // Third event triggers flush
    await batchLogger.log({ type: 'RUN_FAILED', resourceType: 'run', resourceId: 'r3', userId: null, organizationId: 'org_1', metadata: {} });
    expect(store.save).toHaveBeenCalledTimes(3);
  });

  it('logs permission denied events', async () => {
    await logger.logPermissionDenied('user_1', 'workflow:execute', 'wf_1', 'org_1');
    expect(store.save).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'PERMISSION_DENIED' }),
      }),
    );
  });

  // NOTE: STEP_RETRY event type is defined but no test for it because
  // it's never emitted from StepExecutor (TASK-010)
  // TODO: add test once StepExecutor emits STEP_RETRY events
});
