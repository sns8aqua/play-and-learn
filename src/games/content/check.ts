import { validateQuestions } from '@/core/questions/validate';
import { BANK_CONFIGS, bankConfig, type BankConfig } from './banks';
import { bankEntries, countriesFrom, type ContentEntry } from './build';
import { checkPartyWords } from './partyRules';
import { parseContentFile, type FlagItem, type LoadedFile, type ReviewStatus } from './schema';

/** A JSON file as read from disk (or the bundler), before any checks. */
export interface RawFile {
  path: string;
  data: unknown;
}

export interface BankStats {
  bank: string;
  total: number;
  byDifficulty: Record<string, number>;
  byCategory: Record<string, number>;
  byStatus: Record<ReviewStatus, number>;
}

export interface ContentBank {
  config: BankConfig;
  entries: ContentEntry[];
}

export interface CheckOptions {
  /** Release mode turns drafts, needs-recheck items and overdue rechecks into errors. */
  release?: boolean;
  /** Today as YYYY-MM-DD; passed in so checks stay deterministic. */
  today: string;
}

export interface CheckResult {
  errors: string[];
  warnings: string[];
  banks: ContentBank[];
  stats: BankStats[];
}

const count = (target: Record<string, number>, key: string) => {
  target[key] = (target[key] ?? 0) + 1;
};

export function statsFor(bank: string, entries: readonly ContentEntry[]): BankStats {
  const stats: BankStats = {
    bank,
    total: entries.length,
    byDifficulty: {},
    byCategory: {},
    byStatus: { draft: 0, reviewed: 0, 'needs-recheck': 0 },
  };
  for (const e of entries) {
    count(stats.byDifficulty, e.question.difficulty);
    count(stats.byCategory, e.question.category);
    stats.byStatus[e.review.status] += 1;
  }
  return stats;
}

const sample = (ids: string[]) =>
  ids.length > 5 ? `${ids.slice(0, 5).join(', ')}, ... (+${ids.length - 5} more)` : ids.join(', ');

/**
 * Validates every content file: schema and version, review metadata, unique ids across all banks,
 * the per-bank question rules and the review policy. Pure: callers do the file IO.
 */
export function checkContent(files: readonly RawFile[], options: CheckOptions): CheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const byBank = new Map<string, LoadedFile[]>();

  for (const { path, data } of files) {
    const bankId = typeof data === 'object' && data !== null ? (data as { bank?: unknown }).bank : null;
    const config = typeof bankId === 'string' ? bankConfig(bankId) : undefined;
    if (!config) {
      errors.push(`${path}: unknown bank "${String(bankId)}"`);
      continue;
    }
    const parsed = parseContentFile(data, path, config.kind, config.id);
    errors.push(...parsed.errors);
    if (parsed.file) byBank.set(config.id, [...(byBank.get(config.id) ?? []), { path, file: parsed.file }]);
  }
  for (const config of BANK_CONFIGS) {
    if (!byBank.has(config.id)) errors.push(`bank "${config.id}" has no content files`);
  }
  if (errors.length > 0) return { errors, warnings, banks: [], stats: [] };

  const countries = countriesFrom((byBank.get('flag-challenge') ?? []) as LoadedFile<FlagItem>[]);
  const banks: ContentBank[] = [];
  for (const config of BANK_CONFIGS) {
    try {
      banks.push({ config, entries: bankEntries(config, byBank.get(config.id) ?? [], countries) });
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  if (errors.length > 0) return { errors, warnings, banks: [], stats: [] };

  const seen = new Map<string, string>();
  for (const { entries } of banks) {
    for (const e of entries) {
      const first = seen.get(e.question.id);
      if (first) errors.push(`duplicate id "${e.question.id}" (${first} and ${e.file})`);
      else seen.set(e.question.id, e.file);
    }
  }

  const problem = (message: string) => (options.release ? errors : warnings).push(message);
  for (const { config, entries } of banks) {
    for (const message of validateQuestions(
      entries.map((e) => e.question),
      config.rules,
    )) {
      errors.push(`${config.id}: ${message}`);
    }
    const ids = (pick: (e: ContentEntry) => boolean) =>
      entries.filter(pick).map((e) => e.question.id);
    const drafts = ids((e) => e.review.status === 'draft');
    if (drafts.length) problem(`${config.id}: ${drafts.length} draft item(s): ${sample(drafts)}`);
    const recheck = ids((e) => e.review.status === 'needs-recheck');
    if (recheck.length) problem(`${config.id}: ${recheck.length} item(s) need a recheck: ${sample(recheck)}`);
    const overdue = ids((e) => e.recheckBy !== undefined && e.recheckBy < options.today);
    if (overdue.length) problem(`${config.id}: ${overdue.length} overdue recheckBy: ${sample(overdue)}`);
  }

  // Phase 14: prompt banks (party words) also get word rules: banned words, duplicates, coverage.
  for (const { config, entries } of banks) {
    if (config.kind !== 'prompt') continue;
    for (const message of checkPartyWords(entries.map((e) => e.question))) {
      errors.push(`${config.id}: ${message}`);
    }
  }

  return { errors, warnings, banks, stats: banks.map((b) => statsFor(b.config.id, b.entries)) };
}

/** One-line summary per bank for CLI output. */
export function formatStats(stats: BankStats): string {
  const part = (record: Record<string, number>) =>
    Object.entries(record)
      .map(([k, v]) => `${k} ${v}`)
      .join(', ');
  return [
    `${stats.bank}: ${stats.total} items`,
    `  difficulty: ${part(stats.byDifficulty)}`,
    `  category: ${part(stats.byCategory)}`,
    `  review: ${part(stats.byStatus)}`,
  ].join('\n');
}
