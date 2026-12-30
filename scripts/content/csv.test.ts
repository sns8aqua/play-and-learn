import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from './csv';

describe('csv', () => {
  it('parses quotes, doubled quotes, embedded newlines, CRLF and tracks line numbers', () => {
    const { rows, errors } = parseCsv('a,b\r\n"x, y","say ""hi"""\n"two\nlines",z\n\nlast,row');
    expect(errors).toEqual([]);
    expect(rows.map((r) => r.cells)).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['two\nlines', 'z'],
      ['last', 'row'],
    ]);
    expect(rows.map((r) => r.line)).toEqual([1, 2, 3, 6]);
  });
  it('reports an unterminated quote', () => {
    expect(parseCsv('a,"b\nc').errors[0]).toMatch(/line 1: unterminated/);
  });
  it('round-trips through toCsv', () => {
    const data = [['a', 'b,c'], ['"q"', 'x\ny']];
    expect(parseCsv(toCsv(data)).rows.map((r) => r.cells)).toEqual(data);
  });
});
