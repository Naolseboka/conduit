import { describe, it, expect, beforeEach } from 'vitest';
import { SearchIndex, IndexedDocument } from '../src/SearchIndex.js';

function makeDoc(overrides: Partial<IndexedDocument> = {}): IndexedDocument {
  return {
    id: `doc_${Math.random().toString(36).slice(2)}`,
    type: 'workflow',
    fields: { name: 'test workflow', slug: 'test-workflow', status: 'ACTIVE' },
    tags: ['test'],
    organizationId: 'org_1',
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('SearchIndex', () => {
  let index: SearchIndex;

  beforeEach(() => {
    index = new SearchIndex();
  });

  it('starts empty', () => {
    expect(index.size).toBe(0);
  });

  it('indexes and retrieves a document', () => {
    const doc = makeDoc({ id: 'doc_1' });
    index.index(doc);
    expect(index.size).toBe(1);
  });

  it('removes a document', () => {
    const doc = makeDoc({ id: 'doc_remove' });
    index.index(doc);
    index.remove(doc.id);
    expect(index.size).toBe(0);
  });

  it('searches by text in fields', () => {
    index.index(makeDoc({ id: 'd1', fields: { name: 'data pipeline', status: 'ACTIVE' }, tags: [] }));
    index.index(makeDoc({ id: 'd2', fields: { name: 'report generator', status: 'ACTIVE' }, tags: [] }));

    const result = index.search({ q: 'data', organizationId: 'org_1' });
    expect(result.documents).toHaveLength(1);
    expect(result.documents[0].id).toBe('d1');
  });

  it('filters by organization', () => {
    index.index(makeDoc({ id: 'd_org1', organizationId: 'org_1' }));
    index.index(makeDoc({ id: 'd_org2', organizationId: 'org_2' }));

    const result = index.search({ q: '', organizationId: 'org_1' });
    expect(result.documents.every(d => d.organizationId === 'org_1')).toBe(true);
  });

  it('filters by type', () => {
    index.index(makeDoc({ id: 'd_wf', type: 'workflow' }));
    index.index(makeDoc({ id: 'd_run', type: 'run' }));

    const result = index.search({ q: '', organizationId: 'org_1', type: 'workflow' });
    expect(result.documents.every(d => d.type === 'workflow')).toBe(true);
  });

  it('searches by tag', () => {
    index.index(makeDoc({ id: 'd_finance', tags: ['finance', 'daily'] }));
    index.index(makeDoc({ id: 'd_ops', tags: ['ops'] }));

    const result = index.search({ q: 'finance', organizationId: 'org_1' });
    expect(result.documents[0].id).toBe('d_finance');
  });

  it('returns empty results for no match', () => {
    index.index(makeDoc());
    const result = index.search({ q: 'nonexistent_xyz', organizationId: 'org_1' });
    expect(result.total).toBe(0);
  });

  it('respects pagination', () => {
    for (let i = 0; i < 10; i++) {
      index.index(makeDoc({ id: `doc_${i}`, fields: { name: 'paginated', status: 'ACTIVE' }, tags: [] }));
    }
    const result = index.search({ q: 'paginated', organizationId: 'org_1', limit: 3, offset: 0 });
    expect(result.documents).toHaveLength(3);
    expect(result.total).toBe(10);
  });

  // TODO: add tests for concurrent index modifications
  // TODO: test bulk indexAll vs individual index performance
});
