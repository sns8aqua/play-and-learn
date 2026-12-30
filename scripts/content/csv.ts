/** Minimal RFC 4180 CSV reader/writer (quotes, doubled quotes, embedded newlines, CRLF, BOM). */
export interface CsvRow {
  /** 1-based line number where the record starts (for error messages). */
  line: number;
  cells: string[];
}

export function parseCsv(text: string): { rows: CsvRow[]; errors: string[] } {
  const rows: CsvRow[] = [];
  const errors: string[] = [];
  const src = text.startsWith('\uFEFF') ? text.slice(1) : text;
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let wasQuoted = false;
  let line = 1;
  let start = 1;
  let touched = false;

  const endCell = () => {
    cells.push(cell);
    cell = '';
    wasQuoted = false;
  };
  const endRow = () => {
    endCell();
    if (touched && !(cells.length === 1 && cells[0] === '')) rows.push({ line: start, cells });
    cells = [];
    touched = false;
  };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else {
        if (ch === '\n') line++;
        cell += ch;
      }
      continue;
    }
    if (!touched) start = line;
    if (ch === '"' && cell === '' && !wasQuoted) {
      quoted = true;
      wasQuoted = true;
      touched = true;
    } else if (ch === ',') {
      touched = true;
      endCell();
    } else if (ch === '\r') {
      continue;
    } else if (ch === '\n') {
      endRow();
      line++;
    } else {
      touched = true;
      cell += ch;
    }
  }
  if (quoted) errors.push(`line ${start}: unterminated quoted field`);
  else if (touched) endRow();
  return { rows, errors };
}

const needsQuotes = /[",\n\r]/;

export function toCsv(rows: readonly (readonly string[])[]): string {
  return `${rows
    .map((r) => r.map((c) => (needsQuotes.test(c) ? `"${c.replaceAll('"', '""')}"` : c)).join(','))
    .join('\n')}\n`;
}
