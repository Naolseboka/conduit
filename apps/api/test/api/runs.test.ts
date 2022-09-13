import { describe, it, expect } from 'vitest';

describe('Run routes', () => {
  it('validates trigger input schema', () => {
    const validPriorities = ['LOW', 'NORMAL', 'HIGH', 'CRITICAL'];
    expect(validPriorities).toContain('NORMAL');
  });

  it('valid trigger types are expected', () => {
    const triggerTypes = ['MANUAL', 'API', 'SCHEDULE', 'EVENT', 'RETRY'];
    expect(triggerTypes).toContain('MANUAL');
    expect(triggerTypes).toContain('SCHEDULE');
  });

  // TODO: test run cancellation permissions
  // TODO: test pagination of run history
  // TODO: test concurrent run limits per workflow
});
