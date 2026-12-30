import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { bankConfig } from '../../src/games/content/banks.ts';
import { checkContent, formatStats, type RawFile } from '../../src/games/content/check.ts';
import { formatContent } from './format.ts';
import { importCsv } from './import.ts';
import { buildExportCsv, buildHtml, buildMarkdown } from './report.ts';

const CONTENT_DIR = 'content';

function listJson(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return listJson(path);
      return name.endsWith('.json') ? [path] : [];
    });
}

/** Reads every content JSON file; unreadable JSON is reported, not thrown. */
export function readContent(): { files: RawFile[]; errors: string[] } {
  const files: RawFile[] = [];
  const errors: string[] = [];
  for (const path of listJson(CONTENT_DIR)) {
    try {
      files.push({ path, data: JSON.parse(readFileSync(path, 'utf8')) });
    } catch (e) {
      errors.push(`${path}: invalid JSON (${e instanceof Error ? e.message : String(e)})`);
    }
  }
  return { files, errors };
}

const today = () => new Date().toISOString().slice(0, 10);

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

function load(release = false) {
  const { files, errors } = readContent();
  const result = checkContent(files, { release, today: today() });
  return { ...result, errors: [...errors, ...result.errors] };
}

function validate(args: string[]): number {
  const release = args.includes('--release');
  const result = load(release);
  for (const s of result.stats) console.log(formatStats(s));
  for (const w of result.warnings) console.warn(`warning: ${w}`);
  for (const e of result.errors) console.error(`error: ${e}`);
  const total = result.stats.reduce((n, s) => n + s.total, 0);
  console.log(
    `${total} items, ${result.errors.length} error(s), ${result.warnings.length} warning(s)${release ? ' [release mode]' : ''}`,
  );
  return result.errors.length ? 1 : 0;
}

function report(): number {
  const result = load();
  if (result.errors.length) {
    for (const e of result.errors) console.error(`error: ${e}`);
    return 1;
  }
  writeFileSync('docs/content-report.md', buildMarkdown(result.banks));
  writeFileSync('docs/content-report.html', buildHtml(result.banks));
  console.log('wrote docs/content-report.md and docs/content-report.html');
  return 0;
}

function exportCsv(args: string[]): number {
  if (!args.includes('--csv')) {
    console.error('usage: npm run content:export -- --csv [--out <file>]');
    return 1;
  }
  const result = load();
  if (result.errors.length) {
    for (const e of result.errors) console.error(`error: ${e}`);
    return 1;
  }
  const out = flag(args, '--out') ?? 'docs/content-export.csv';
  writeFileSync(out, buildExportCsv(result.banks));
  console.log(`wrote ${out}`);
  return 0;
}

function importCommand(args: string[]): number {
  const file = args.find((a) => !a.startsWith('--') && a !== flag(args, '--bank') && a !== flag(args, '--source'));
  const bank = flag(args, '--bank');
  if (!file || !bank) {
    console.error('usage: npm run content:import -- <file.csv> --bank <id> [--source "<text>"] [--dry-run]');
    return 1;
  }
  if (!bankConfig(bank)) {
    console.error(`unknown bank "${bank}"`);
    return 1;
  }
  const { files, errors: readErrors } = readContent();
  if (readErrors.length) {
    for (const e of readErrors) console.error(`error: ${e}`);
    return 1;
  }
  const result = importCsv(readFileSync(file, 'utf8'), bank, files, {
    source: flag(args, '--source'),
    today: today(),
  });
  if (result.errors.length) {
    for (const e of result.errors) console.error(`error: ${e}`);
    console.error('nothing was written');
    return 1;
  }
  if (args.includes('--dry-run')) {
    console.log(`dry run: ${result.added} item(s) would be added to ${result.changes.length} file(s)`);
    return 0;
  }
  for (const { path, data } of result.changes) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, formatContent(data));
  }
  console.log(`added ${result.added} draft item(s): ${result.changes.map((c) => c.path).join(', ')}`);
  console.log('next: npm run validate:questions, review the items, then npm run content:report');
  return 0;
}

export function run(command: string, args: string[]): number {
  switch (command) {
    case 'validate':
      return validate(args);
    case 'report':
      return report();
    case 'export':
      return exportCommand(args);
    case 'import':
      return importCommand(args);
    default:
      console.error('commands: validate [--release] | report | export --csv | import <file.csv> --bank <id>');
      return 1;
  }
}
const exportCommand = exportCsv;
