import { describe, it, expect } from 'vitest';
import { CronParser } from '../src/CronParser.js';

describe('CronParser', () => {
  describe('isValid', () => {
    it('validates a standard expression', () => {
      expect(CronParser.isValid('0 9 * * *')).toBe(true);
    });

    it('rejects a 6-part expression', () => {
      expect(CronParser.isValid('0 9 * * * *')).toBe(false);
    });

    it('rejects empty string', () => {
      expect(CronParser.isValid('')).toBe(false);
    });
  });

  describe('parse', () => {
    it('returns valid result for good expression', () => {
      const result = CronParser.parse('0 * * * *');
      expect(result.isValid).toBe(true);
      expect(result.nextRunAt).toBeInstanceOf(Date);
    });

    it('returns invalid result for bad expression', () => {
      const result = CronParser.parse('not-a-cron');
      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('getNextDate', () => {
    it('computes next run for hourly cron', () => {
      const after = new Date('2024-06-15T10:30:00.000Z');
      const next = CronParser.getNextDate('0 * * * *', after);
      expect(next.getUTCHours()).toBe(11);
      expect(next.getUTCMinutes()).toBe(0);
    });
  });

  describe('describe', () => {
    it('describes a daily cron', () => {
      expect(CronParser.describe('0 9 * * *')).toContain('9:00');
    });

    it('handles invalid expression', () => {
      expect(CronParser.describe('bad')).toBe('Invalid expression');
    });
  });
});
