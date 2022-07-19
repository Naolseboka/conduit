import { describe, it, expect } from 'vitest';
import { QueryParser } from '../src/QueryParser.js';

describe('QueryParser', () => {
  const parser = new QueryParser();

  describe('parse', () => {
    it('parses simple terms', () => {
      const result = parser.parse('data pipeline');
      expect(result.terms).toEqual(['data', 'pipeline']);
      expect(result.filters).toEqual({});
    });

    it('parses key:value filters', () => {
      const result = parser.parse('status:active tag:finance');
      expect(result.terms).toHaveLength(0);
      expect(result.filters).toEqual({ status: 'active', tag: 'finance' });
    });

    it('parses mixed terms and filters', () => {
      const result = parser.parse('report status:active');
      expect(result.terms).toEqual(['report']);
      expect(result.filters.status).toBe('active');
    });

    it('handles empty string', () => {
      const result = parser.parse('');
      expect(result.terms).toHaveLength(0);
      expect(result.filters).toEqual({});
    });

    it('lowercases terms', () => {
      const result = parser.parse('DataPipeline');
      expect(result.terms).toEqual(['datapipeline']);
    });
  });

  describe('getStatusFilter', () => {
    it('maps active to expected statuses', () => {
      const parsed = parser.parse('status:active');
      const statuses = parser.getStatusFilter(parsed);
      expect(statuses).toContain('ACTIVE');
      expect(statuses).toContain('PAUSED');
      // Documents the bug: CANCELLED is incorrectly included in 'active' group
      expect(statuses).toContain('CANCELLED'); // BUG (TASK-008)
    });

    it('returns specific status for unknown group', () => {
      const parsed = parser.parse('status:DRAFT');
      const statuses = parser.getStatusFilter(parsed);
      expect(statuses).toContain('DRAFT');
    });
  });
});
