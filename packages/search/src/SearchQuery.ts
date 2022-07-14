import { SearchIndex, SearchQuery as IndexSearchQuery, SearchResult } from './SearchIndex';

export interface SearchFilters {
  resourceTypes?: Array<'workflow' | 'execution' | 'schedule' | 'worker'>;
  tags?: string[];
  updatedAfter?: Date;
  updatedBefore?: Date;
}

export interface FullSearchQuery {
  query: string;
  orgId: string;
  filters?: SearchFilters;
  limit?: number;
  offset?: number;
  sortBy?: 'relevance' | 'updatedAt';
}

export class SearchQueryBuilder {
  constructor(private readonly index: SearchIndex) {}

  execute(query: FullSearchQuery): SearchResult {
    const indexQuery: IndexSearchQuery = {
      query: query.query,
      orgId: query.orgId,
      resourceTypes: query.filters?.resourceTypes,
      limit: query.limit ?? 20,
      offset: query.offset ?? 0,
    };

    const baseResult = this.index.search(indexQuery);

    // Apply additional filters
    let docs = baseResult.documents;

    if (query.filters?.tags && query.filters.tags.length > 0) {
      docs = docs.filter(d =>
        query.filters!.tags!.some(tag => d.tags.includes(tag))
      );
    }

    if (query.filters?.updatedAfter) {
      docs = docs.filter(d => d.updatedAt >= query.filters!.updatedAfter!);
    }

    if (query.filters?.updatedBefore) {
      docs = docs.filter(d => d.updatedAt <= query.filters!.updatedBefore!);
    }

    if (query.sortBy === 'updatedAt') {
      docs = [...docs].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    }

    return {
      ...baseResult,
      documents: docs,
      total: docs.length,
    };
  }
}
