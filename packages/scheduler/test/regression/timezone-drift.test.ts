import { describe, it, expect } from 'vitest';
import { CronParser } from '../../src/CronParser.js';

// Regression: BUG-1 — timezone offset drift caused next-run to be computed
// in local server time rather than the schedule's configured timezone.
// Manifested on servers where TZ !== schedule timezone after a DST boundary.
describe('CronParser timezone drift regression (BUG-1)', () => {
  it('computes next run in schedule timezone not server timezone', () => {
    const after = new Date('2024-03-31T01:30:00Z');
    const result = CronParser.parse('0 9 * * *', 'Europe/Helsinki', after);
    expect(result.isValid).toBe(true);
    expect(result.nextRunAt).toBeDefined();
    // Next 09:00 Helsinki = 06:00 UTC after DST spring-forward
    expect(result.nextRunAt!.getUTCHours()).toBe(6);
  });
});
