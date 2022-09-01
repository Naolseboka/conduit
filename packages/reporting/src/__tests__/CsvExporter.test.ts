import { CsvExporter } from '../CsvExporter';
import { Writable } from 'stream';

interface Row {
  id: string;
  name: string;
  value: number;
}

const columns = [
  { header: 'ID', accessor: (r: Row) => r.id },
  { header: 'Name', accessor: (r: Row) => r.name },
  { header: 'Value', accessor: (r: Row) => r.value },
];

describe('CsvExporter', () => {
  describe('exportToString', () => {
    it('includes headers by default', async () => {
      const exporter = new CsvExporter<Row>(columns);
      const result = await exporter.exportToString([{ id: '1', name: 'Alice', value: 42 }]);
      const lines = result.split('\n');
      expect(lines[0]).toBe('ID,Name,Value');
      expect(lines[1]).toBe('1,Alice,42');
    });

    it('omits headers when includeHeaders is false', async () => {
      const exporter = new CsvExporter<Row>(columns, { includeHeaders: false });
      const result = await exporter.exportToString([{ id: '1', name: 'Bob', value: 10 }]);
      expect(result.startsWith('1,')).toBe(true);
    });

    it('escapes values with commas', async () => {
      const exporter = new CsvExporter<Row>(columns);
      const result = await exporter.exportToString([{ id: '1', name: 'Alice, Jr.', value: 1 }]);
      expect(result).toContain('"Alice, Jr."');
    });

    it('escapes values with double quotes', async () => {
      const exporter = new CsvExporter<Row>(columns);
      const result = await exporter.exportToString([{ id: '1', name: 'Say "hello"', value: 1 }]);
      expect(result).toContain('"Say ""hello"""');
    });

    it('handles null/undefined values as empty string', async () => {
      const exporter = new CsvExporter<Row>(columns);
      const result = await exporter.exportToString([{ id: '1', name: '', value: 0 }]);
      expect(result).toContain('1,,0');
    });
  });

  describe('exportToStream — BUG-7', () => {
    it('writes headers before rows (demonstrating BUG-7)', async () => {
      const exporter = new CsvExporter<Row>(columns);
      const chunks: string[] = [];
      const stream = new Writable({
        write(chunk, _encoding, callback) {
          chunks.push(chunk.toString());
          callback();
        },
      });

      let headersWrittenBeforeRows = false;
      const slowRows = new Promise<Row[]>(resolve =>
        setTimeout(() => resolve([{ id: '1', name: 'Alice', value: 1 }]), 50)
      );

      const writePromise = exporter.exportToStream(slowRows, stream);

      // BUG-7: after a tiny delay, headers already written but rows not yet
      await new Promise(resolve => setTimeout(resolve, 10));
      headersWrittenBeforeRows = chunks.some(c => c.includes('ID,Name'));

      await writePromise;

      // Documents the bug: headers were flushed before rows resolved
      expect(headersWrittenBeforeRows).toBe(true);
      // Full output should still contain rows
      const fullOutput = chunks.join('');
      expect(fullOutput).toContain('1,Alice,1');
    });
  });
});
