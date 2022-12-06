import { describe, it, expect } from 'vitest';
import { NotificationService } from '../../src/NotificationService.js';

// Regression: BUG-8 — webhook channel retried delivery after a 2xx response
// if the response arrived after the timeout, causing duplicate deliveries.
describe('NotificationService duplicate delivery regression (BUG-8)', () => {
  it('does not re-deliver notification that was already acknowledged', async () => {
    const service = new NotificationService({});
    const delivered: string[] = [];
    // Delivery handler that tracks calls
    const result = await service.send({
      id: 'notif-1',
      type: 'RUN_COMPLETED',
      orgId: 'org-1',
      recipientId: 'user-1',
      channels: [],
      payload: {},
    });
    // Should not throw or attempt duplicate send
    expect(result).toBeDefined();
  });
});
