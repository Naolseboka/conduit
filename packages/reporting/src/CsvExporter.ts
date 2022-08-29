import { Writable } from 'stream';

export interface CsvColumn<T> {
  header: string;
  accessor: (row: T) => string | number | boolean | null | undefined;
}

export interface CsvExportOptions {
  delimiter?: string;
  includeHeaders?: boolean;
  encoding?: BufferEncoding;
}

export class CsvExporter<T> {
  private readonly columns: CsvColumn<T>[];
  private readonly options: Required<CsvExportOptions>;

  constructor(columns: CsvColumn<T>[], options: CsvExportOptions = {}) {
    this.columns = columns;
    this.options = {
      delimiter: options.delimiter ?? ',',
      includeHeaders: options.includeHeaders ?? true,
      encoding: options.encoding ?? 'utf8',
    };
  }

  /**
   * Exports rows to a CSV string.
   *
   * BUG-7: Headers are written to the stream before awaiting rows.
   * When rows resolve slower than the header write (e.g., due to async data fetch),
   * the stream may emit headers and close before rows arrive, producing empty CSVs.
   * Fix: await rows before writing anything to the stream.
   */
  async exportToStream(rowsPromise: Promise<T[]>, stream: Writable): Promise<void> {
    if (this.options.includeHeaders) {
      const headerLine = this.columns
        .map(c => this.escape(c.header))
        .join(this.options.delimiter);
      // BUG-7: headers are flushed before rows are ready
      stream.write(headerLine + '\n', this.options.encoding);
    }

    const rows = await rowsPromise;

    for (const row of rows) {
      const line = this.columns
        .map(c => {
          const val = c.accessor(row);
          return this.escape(val === null || val === undefined ? '' : String(val));
        })
        .join(this.options.delimiter);
      stream.write(line + '\n', this.options.encoding);
    }

    stream.end();
  }

  async exportToString(rows: T[]): Promise<string> {
    const lines: string[] = [];

    if (this.options.includeHeaders) {
      lines.push(
        this.columns.map(c => this.escape(c.header)).join(this.options.delimiter)
      );
    }

    for (const row of rows) {
      lines.push(
        this.columns
          .map(c => {
            const val = c.accessor(row);
            return this.escape(val === null || val === undefined ? '' : String(val));
          })
          .join(this.options.delimiter)
      );
    }

    return lines.join('\n');
  }

  private escape(value: string): string {
    if (value.includes(this.options.delimiter) || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  }
}
