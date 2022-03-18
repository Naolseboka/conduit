import { describe, it, expect } from 'vitest';
import {
  addSeconds,
  addMinutes,
  addDays,
  diffMs,
  diffSeconds,
  isExpired,
  startOfDay,
  endOfDay,
  formatDuration,
  encodeCursor,
  decodeCursor,
} from '../src/index.js';

describe('dates', () => {
  describe('addSeconds', () => {
    it('adds seconds to a date', () => {
      const base = new Date('2024-01-15T10:00:00.000Z');
      const result = addSeconds(base, 30);
      expect(result.toISOString()).toBe('2024-01-15T10:00:30.000Z');
    });

    it('handles negative seconds', () => {
      const base = new Date('2024-01-15T10:00:30.000Z');
      expect(addSeconds(base, -30).toISOString()).toBe('2024-01-15T10:00:00.000Z');
    });
  });

  describe('addDays', () => {
    it('adds days correctly', () => {
      const base = new Date('2024-01-15T00:00:00.000Z');
      expect(addDays(base, 7).toISOString()).toBe('2024-01-22T00:00:00.000Z');
    });
  });

  describe('diffMs', () => {
    it('calculates difference in milliseconds', () => {
      const a = new Date('2024-01-15T10:00:30.000Z');
      const b = new Date('2024-01-15T10:00:00.000Z');
      expect(diffMs(a, b)).toBe(30000);
    });
  });

  describe('diffSeconds', () => {
    it('returns floored seconds', () => {
      const a = new Date('2024-01-15T10:00:31.500Z');
      const b = new Date('2024-01-15T10:00:00.000Z');
      expect(diffSeconds(a, b)).toBe(31);
    });
  });

  describe('isExpired', () => {
    it('returns true when past TTL', () => {
      const old = new Date(Date.now() - 10000);
      expect(isExpired(old, 5000)).toBe(true);
    });

    it('returns false within TTL', () => {
      const recent = new Date(Date.now() - 1000);
      expect(isExpired(recent, 5000)).toBe(false);
    });
  });

  describe('startOfDay', () => {
    it('returns UTC midnight', () => {
      const d = new Date('2024-06-15T14:30:00.000Z');
      expect(startOfDay(d).toISOString()).toBe('2024-06-15T00:00:00.000Z');
    });
  });

  describe('endOfDay', () => {
    it('returns end of UTC day', () => {
      const d = new Date('2024-06-15T14:30:00.000Z');
      expect(endOfDay(d).toISOString()).toBe('2024-06-15T23:59:59.999Z');
    });
  });

  describe('formatDuration', () => {
    it('formats milliseconds', () => {
      expect(formatDuration(500)).toBe('500ms');
    });
    it('formats seconds', () => {
      expect(formatDuration(2500)).toBe('2.5s');
    });
    it('formats minutes', () => {
      expect(formatDuration(125000)).toBe('2m 5s');
    });
    it('formats hours', () => {
      expect(formatDuration(3665000)).toBe('1h 1m');
    });
  });

  describe('cursor encoding', () => {
    it('encodes and decodes cursor', () => {
      const value = '2024-01-15T10:00:00.000Z';
      expect(decodeCursor(encodeCursor(value))).toBe(value);
    });
  });

  // TODO: add edge case tests for DST transitions and leap seconds
});

describe('addMinutes', () => {
  it('adds minutes correctly', () => {
    const base = new Date('2024-01-15T10:00:00.000Z');
    expect(addMinutes(base, 90).toISOString()).toBe('2024-01-15T11:30:00.000Z');
  });
});
