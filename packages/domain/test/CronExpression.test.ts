import { describe, it, expect } from 'vitest';
import { CronExpression } from '../src/schedule/CronExpression.js';
import { ValidationError } from '@conduit/shared';

describe('CronExpression', () => {
  describe('validation', () => {
    it('accepts a valid every-minute expression', () => {
      const cron = new CronExpression('* * * * *');
      expect(cron.isValid()).toBe(true);
    });

    it('accepts a valid complex expression', () => {
      const cron = new CronExpression('0 9 * * 1-5');
      expect(cron.isValid()).toBe(true);
    });

    it('rejects invalid number of parts', () => {
      expect(() => new CronExpression('* * *')).toThrow(ValidationError);
    });

    it('accepts step syntax', () => {
      const cron = new CronExpression('*/15 * * * *');
      expect(cron.isValid()).toBe(true);
    });

    it('accepts list syntax', () => {
      const cron = new CronExpression('0 9,18 * * *');
      expect(cron.isValid()).toBe(true);
    });

    it('accepts range syntax', () => {
      const cron = new CronExpression('0 9 1-15 * *');
      expect(cron.isValid()).toBe(true);
    });
  });

  describe('getNextDate', () => {
    it('computes next run for every hour', () => {
      const cron = new CronExpression('0 * * * *');
      const after = new Date('2024-06-15T10:30:00.000Z');
      const next = cron.getNextDate(after);
      expect(next.getUTCMinutes()).toBe(0);
      expect(next.getUTCHours()).toBe(11);
    });

    it('computes next run for specific time', () => {
      const cron = new CronExpression('30 9 * * *');
      const after = new Date('2024-06-15T08:00:00.000Z');
      const next = cron.getNextDate(after);
      expect(next.getUTCHours()).toBe(9);
      expect(next.getUTCMinutes()).toBe(30);
    });

    it('advances to the next day if time has passed', () => {
      const cron = new CronExpression('0 8 * * *');
      const after = new Date('2024-06-15T10:00:00.000Z');
      const next = cron.getNextDate(after);
      expect(next.getUTCDate()).toBe(16);
      expect(next.getUTCHours()).toBe(8);
    });

    it('respects every-N-minutes syntax', () => {
      const cron = new CronExpression('*/5 * * * *');
      const after = new Date('2024-06-15T10:01:00.000Z');
      const next = cron.getNextDate(after);
      expect(next.getUTCMinutes()).toBe(5);
    });
  });

  describe('describe', () => {
    it('describes an hourly cron', () => {
      const cron = new CronExpression('0 12 * * *');
      expect(cron.describe()).toContain('12:00');
    });
  });

  // TODO: add edge case tests for February 29th and year boundaries
  // TODO: test timezone-aware next run calculations
});
