import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkContent, type RawFile } from '../../src/games/content/check';
import { buildExportCsv, buildHtml, buildMarkdown } from './report';
import { formatContent } from './format';
import { parseCsv } from './csv';

const modules = import.meta.glob('../../content/**/*.json', { eager: true, import: 'default' });
const FILES: RawFile[] = Object.entries(modules).map(([path, data]) => ({
  path: path.replace('../../', ''),
  data,
}));
const banks = checkContent(FILES, { today: '2026-12-30' }).banks;
const ids = banks.flatMap((b) => b.entries.map((e) => e.question.id));

describe('content report', () => {
  it('lists every question id exactly once, in every format', () => {
    const md = buildMarkdown(banks);
    const html = buildHtml(banks);
    for (const id of ids) {
      expect(md.match(new RegExp(`##### ${id} `, 'g'))?.length, id).toBe(1);
      expect(html.match(new RegExp(`<code>${id}</code>`, 'g'))?.length, id).toBe(1);
    }
    expect(md.match(/^##### /gm)).toHaveLength(ids.length);
    const csv = parseCsv(buildExportCsv(banks)).rows;
    expect(csv.slice(1).map((r) => r.cells[1])).toEqual(ids);
  });
  it('is deterministic and groups game > category > difficulty', () => {
    expect(buildMarkdown(banks)).toBe(buildMarkdown(banks));
    const md = buildMarkdown(banks);
    expect(md.indexOf('## Trivia Battle')).toBeLessThan(md.indexOf('### Animals'));
    expect(md.indexOf('#### easy (12)')).toBeGreaterThan(0);
    expect(md).toMatch(/✅ \*\*Lion\*\*/);
  });
  it('the html is self-contained with a filter', () => {
    const html = buildHtml(banks);
    expect(html).toContain('id="filter"');
    expect(html).not.toMatch(/<(script|link)[^>]+(src|href)=/);
  });
});

describe('formatContent', () => {
  it('round-trips and keeps small objects inline', () => {
    const data = { a: [{ id: 'x', label: 'y' }], long: 'z'.repeat(150) };
    const text = formatContent(data);
    expect(JSON.parse(text)).toEqual(data);
    expect(text).toContain('{ "id": "x", "label": "y" }');
  });
  it('reproduces the committed content files byte for byte', () => {
    for (const f of FILES) expect(formatContent(f.data), f.path).toBe(readFileSync(f.path, 'utf8'));
  });
});
