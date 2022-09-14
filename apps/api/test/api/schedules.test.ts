import { describe, it, expect } from 'vitest';
import { CronParser } from '@conduit/scheduler';

describe('Schedule routes', () => {
  describe('cron validation', () => {
    it('accepts valid cron expressions', () => {
      const valid = ['0 * * * *', '*/15 * * * *', '0 9 * * 1-5', '30 6 1 * *'];
      valid.forEach(expr => {
        expect(CronParser.isValid(expr)).toBe(true);
      });
    });

    it('rejects invalid cron expressions', () => {
      const invalid = ['not-a-cron', '* * *', '60 * * * *', ''];
      invalid.forEach(expr => {
        expect(CronParser.isValid(expr)).toBe(false);
      });
    });
  });

  // TODO: test schedule activation/deactivation
  // TODO: test next_run_at computation on create
  // TODO: test duplicate schedule prevention per workflow
});
