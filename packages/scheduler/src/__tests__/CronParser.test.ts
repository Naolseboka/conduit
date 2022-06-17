import { CronParser } from '../CronParser';
import { InvalidCronExpressionError } from '@conduit/domain';

describe('CronParser', () => {
  describe('isValidExpression', () => {
    it('accepts valid 5-field cron', () => {
      expect(CronParser.isValidExpression('0 9 * * 1-5')).toBe(true);
    });

    it('accepts every-minute expression', () => {
      expect(CronParser.isValidExpression('* * * * *')).toBe(true);
    });

    it('accepts step expression', () => {
      expect(CronParser.isValidExpression('*/15 * * * *')).toBe(true);
    });

    it('accepts range expression', () => {
      expect(CronParser.isValidExpression('0 9-17 * * *')).toBe(true);
    });

    it('rejects too few fields', () => {
      expect(CronParser.isValidExpression('* * *')).toBe(false);
    });

    it('rejects out-of-range minute', () => {
      expect(CronParser.isValidExpression('60 * * * *')).toBe(false);
    });

    it('rejects out-of-range hour', () => {
      expect(CronParser.isValidExpression('0 24 * * *')).toBe(false);
    });
  });

  describe('getNextRunAfter', () => {
    it('returns a date in the future', () => {
      const now = new Date('2024-06-01T10:00:00Z');
      const result = CronParser.getNextRunAfter('0 12 * * *', 'UTC', now);
      expect(result.nextRunAt.getTime()).toBeGreaterThan(now.getTime());
    });

    it('throws on invalid expression', () => {
      expect(() => CronParser.getNextRunAfter('invalid', 'UTC')).toThrow(InvalidCronExpressionError);
    });

    it('uses provided reference time', () => {
      const after = new Date('2024-01-01T00:00:00Z');
      const result = CronParser.getNextRunAfter('0 6 * * *', 'UTC', after);
      expect(result.after).toEqual(after);
      expect(result.expression).toBe('0 6 * * *');
    });
  });

  describe('getNextNRuns', () => {
    it('returns the correct number of runs', () => {
      const after = new Date('2024-06-01T00:00:00Z');
      const runs = CronParser.getNextNRuns('0 9 * * *', 'UTC', 5, after);
      expect(runs).toHaveLength(5);
    });

    it('returns dates in ascending order', () => {
      const after = new Date('2024-06-01T00:00:00Z');
      const runs = CronParser.getNextNRuns('0 * * * *', 'UTC', 3, after);
      for (let i = 1; i < runs.length; i++) {
        expect(runs[i].getTime()).toBeGreaterThan(runs[i - 1].getTime());
      }
    });

    it('throws on invalid expression', () => {
      expect(() => CronParser.getNextNRuns('bad expr', 'UTC', 3)).toThrow();
    });
  });

  describe('describeExpression', () => {
    it('describes midnight schedule', () => {
      expect(CronParser.describeExpression('0 0 * * *')).toBe('Every day at midnight');
    });

    it('describes hourly at fixed minute', () => {
      expect(CronParser.describeExpression('*/15 * * * *')).toBe('Every 15 minutes');
    });

    it('describes daily at hour', () => {
      expect(CronParser.describeExpression('0 9 * * *')).toBe('Every day at 9:00');
    });
  });
});
