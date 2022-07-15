export interface ParsedQuery {
  terms: string[];
  filters: Record<string, string>;
}

export class QueryParser {
  parse(query: string): ParsedQuery {
    const terms: string[] = [];
    const filters: Record<string, string> = {};

    for (const token of query.trim().split(/\s+/).filter(Boolean)) {
      const match = token.match(/^(\w+):(.+)$/);
      if (match) {
        filters[match[1]] = match[2];
      } else {
        terms.push(token);
      }
    }

    return { terms, filters };
  }

  getStatusFilter(parsed: ParsedQuery): string[] | undefined {
    const status = parsed.filters['status'];
    return status ? status.split(',') : undefined;
  }
}
