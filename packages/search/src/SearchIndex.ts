export type ResourceType = 'workflow' | 'execution' | 'schedule' | 'worker';

export interface SearchDocument {
  id: string;
  resourceType: ResourceType;
  resourceId: string;
  content: string;
  orgId: string;
  tags: string[];
  updatedAt: Date;
  score?: number;
}

export interface SearchQuery {
  query: string;
  orgId: string;
  resourceTypes?: ResourceType[];
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  documents: SearchDocument[];
  total: number;
  query: string;
  durationMs: number;
}

export class SearchIndex {
  private documents: SearchDocument[] = [];

  upsert(doc: SearchDocument): void {
    const idx = this.documents.findIndex(
      d => d.resourceType === doc.resourceType && d.resourceId === doc.resourceId && d.orgId === doc.orgId
    );
    if (idx >= 0) {
      this.documents[idx] = doc;
    } else {
      this.documents.push(doc);
    }
  }

  remove(resourceType: ResourceType, resourceId: string, orgId: string): boolean {
    const before = this.documents.length;
    this.documents = this.documents.filter(
      d => !(d.resourceType === resourceType && d.resourceId === resourceId && d.orgId === orgId)
    );
    return this.documents.length < before;
  }

  search(query: SearchQuery): SearchResult {
    const startTime = Date.now();
    const terms = query.query.toLowerCase().trim().split(/\s+/).filter(Boolean);

    const filtered = this.documents.filter(doc => {
      if (doc.orgId !== query.orgId) return false;
      if (query.resourceTypes && !query.resourceTypes.includes(doc.resourceType)) return false;

      const content = doc.content.toLowerCase();
      return terms.every(term => content.includes(term) || doc.tags.some(t => t.toLowerCase().includes(term)));
    });

    // Score by number of term matches
    const scored = filtered.map(doc => {
      const content = doc.content.toLowerCase();
      const matchCount = terms.reduce((acc, term) => {
        const matches = (content.match(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) ?? []).length;
        return acc + matches;
      }, 0);
      return { ...doc, score: matchCount };
    }).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

    const offset = query.offset ?? 0;
    const limit = query.limit ?? 20;

    return {
      documents: scored.slice(offset, offset + limit),
      total: scored.length,
      query: query.query,
      durationMs: Date.now() - startTime,
    };
  }

  removeByOrg(orgId: string): number {
    const before = this.documents.length;
    this.documents = this.documents.filter(d => d.orgId !== orgId);
    return before - this.documents.length;
  }

  count(orgId?: string): number {
    if (!orgId) return this.documents.length;
    return this.documents.filter(d => d.orgId === orgId).length;
  }
}
