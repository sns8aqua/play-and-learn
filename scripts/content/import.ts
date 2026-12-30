import { validateQuestions } from '../../src/core/questions/validate.ts';
import { bankConfig } from '../../src/games/content/banks.ts';
import { mcqEntries, oddEntries, tfEntries } from '../../src/games/content/build.ts';
import { checkContent, type RawFile } from '../../src/games/content/check.ts';
import {
  CONTENT_SCHEMA_VERSION,
  isValidDate,
  parseContentFile,
  type BankKind,
  type ContentFile,
  type ContentItem,
  type McqItem,
  type OddItem,
  type PromptItem,
  type TfItem,
  type WordItem,
} from '../../src/games/content/schema.ts';
import { parseCsv } from './csv.ts';

/** Bank kinds that can be imported from a CSV (the Phase 9 kinds are edited as JSON only). */
type ImportableKind = Extract<BankKind, 'mcq' | 'tf' | 'flag' | 'odd' | 'guess' | 'word' | 'prompt'>;
const isImportable = (kind: BankKind): kind is ImportableKind => kind in CSV_LAYOUTS;

/** Column layout per bank kind. `required` columns must be present and non-empty. */
export const CSV_LAYOUTS: Record<ImportableKind, { required: string[]; optional: string[] }> = {
  mcq: {
    required: ['category', 'difficulty', 'prompt', 'correct', 'wrong1', 'wrong2', 'wrong3', 'explanation'],
    optional: ['source', 'volatile', 'recheck_by'],
  },
  tf: {
    required: ['difficulty', 'statement', 'answer', 'explanation'],
    optional: ['category', 'source', 'volatile', 'recheck_by'],
  },
  flag: {
    required: ['code', 'name', 'continent', 'difficulty', 'fact'],
    optional: ['source', 'volatile', 'recheck_by'],
  },
  odd: {
    required: ['category', 'difficulty', 'item1', 'item2', 'item3', 'item4', 'odd', 'explanation'],
    optional: ['item5', 'item6', 'source', 'volatile', 'recheck_by'],
  },
  guess: {
    required: ['code', 'difficulty', 'clue1', 'clue2', 'clue3', 'clue4'],
    optional: ['aliases', 'source', 'volatile', 'recheck_by'],
  },
  // Phase 14: party words (Charades and Pictionary).
  prompt: {
    required: ['category', 'difficulty', 'text'],
    optional: ['source', 'volatile', 'recheck_by'],
  },
  // Word Scramble (Phase 11): `accepted` lists other words with the same letters, separated by |.
  word: {
    required: ['category', 'difficulty', 'word'],
    optional: ['clue', 'accepted', 'source', 'volatile', 'recheck_by'],
  },
};

export interface ImportOptions {
  /** Default `review.source` for rows without a `source` cell (for example "Open Trivia DB (CC BY-SA 4.0)"). */
  source?: string;
  /** Today, YYYY-MM-DD, for the post-import validation. */
  today: string;
}

export interface ImportResult {
  errors: string[];
  /** Files to write: the full new content of every file that changed. Empty when `errors` is not. */
  changes: { path: string; data: ContentFile }[];
  added: number;
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const norm = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();

function nextNumbers(ids: Iterable<string>, prefix: string) {
  const max: Record<string, number> = {};
  for (const id of ids) {
    const m = new RegExp(`^${prefix}-(easy|medium|hard)-(\\d+)$`).exec(id);
    if (m) max[m[1]!] = Math.max(max[m[1]!] ?? 0, Number(m[2]));
  }
  return (tier: string) => {
    max[tier] = (max[tier] ?? 0) + 1;
    return `${prefix}-${tier}-${String(max[tier]).padStart(2, '0')}`;
  };
}

/**
 * Converts CSV text into new draft items for one bank and validates the result. Pure: no file IO.
 * Nothing is returned for writing unless every row and the whole bank validate.
 */
export function importCsv(
  csv: string,
  bankId: string,
  existing: readonly RawFile[],
  options: ImportOptions,
): ImportResult {
  const fail = (errors: string[]): ImportResult => ({ errors, changes: [], added: 0 });
  const config = bankConfig(bankId);
  if (!config) return fail([`unknown bank "${bankId}"`]);
  if (!isImportable(config.kind)) return fail([`bank "${bankId}" cannot be imported from a CSV; edit its JSON`]);
  const layout = CSV_LAYOUTS[config.kind];

  const parsed = parseCsv(csv);
  if (parsed.errors.length) return fail(parsed.errors);
  const [headerRow, ...dataRows] = parsed.rows;
  if (!headerRow) return fail(['the CSV is empty']);
  const header = headerRow.cells.map((h) => h.trim().toLowerCase());
  const known = [...layout.required, ...layout.optional];
  const errors: string[] = [];
  for (const col of header) if (!known.includes(col)) errors.push(`line ${headerRow.line}: unknown column "${col}"`);
  for (const col of layout.required) {
    if (!header.includes(col)) errors.push(`line ${headerRow.line}: missing required column "${col}"`);
  }
  if (new Set(header).size !== header.length) errors.push(`line ${headerRow.line}: duplicate column`);
  if (errors.length) return fail(errors);
  if (dataRows.length === 0) return fail(['the CSV has a header but no rows']);

  const bankFiles = existing.filter((f) => (f.data as { bank?: unknown })?.bank === bankId);
  const existingItems = bankFiles.flatMap((f) => ((f.data as ContentFile).items ?? []) as ContentItem[]);
  const allIds = existing.flatMap((f) =>
    (((f.data as ContentFile)?.items ?? []) as { id?: string }[]).map((i) => String(i.id)),
  );
  const nextId = config.idPrefix ? nextNumbers(allIds, config.idPrefix) : null;
  const usedIds = new Set(allIds);
  const usedPrompts = new Set(
    existingItems.map((i) => norm((i as McqItem | TfItem).prompt ?? '')).filter(Boolean),
  );
  // Odd One Out has no prompt, so duplicates are detected by the (sorted) set of items.
  const setKey = (items: readonly string[]) => items.map(norm).sort().join('|');
  const usedSets = new Set(
    existingItems.flatMap((i) => ((i as OddItem).items ? [setKey((i as OddItem).items)] : [])),
  );
  // Phase 14: party words are unique by their (normalised) text.
  const usedTexts = new Set(
    existingItems.map((i) => norm((i as PromptItem).text ?? '')).filter(Boolean),
  );
  const usedWords = new Set(
    existingItems.flatMap((i) => ((i as WordItem).word ? [(i as WordItem).word] : [])),
  );
  const flagCodes = new Set(
    existing
      .filter((f) => (f.data as { bank?: unknown })?.bank === 'flag-challenge')
      .flatMap((f) => ((f.data as ContentFile).items as { code: string }[]).map((i) => i.code)),
  );

  const added: { item: ContentItem; line: number }[] = [];
  for (const row of dataRows) {
    const at = `line ${row.line}`;
    if (row.cells.length > header.length) {
      errors.push(`${at}: ${row.cells.length} cells but the header has ${header.length} columns`);
      continue;
    }
    const cell = (name: string) => (row.cells[header.indexOf(name)] ?? '').trim();
    const missing = layout.required.filter((c) => cell(c) === '');
    if (missing.length) {
      errors.push(`${at}: missing ${missing.join(', ')}`);
      continue;
    }
    const source = cell('source') || options.source || '';
    if (!source) {
      errors.push(`${at}: no source (add a "source" cell or pass --source)`);
      continue;
    }
    const volatile = ['true', 'yes', '1'].includes(cell('volatile').toLowerCase());
    const recheck = cell('recheck_by');
    if (recheck && !isValidDate(recheck)) errors.push(`${at}: recheck_by must be YYYY-MM-DD`);
    const meta = {
      review: { status: 'draft' as const, by: '', on: '', source },
      volatile,
      ...(recheck ? { recheckBy: recheck } : {}),
    };
    const difficulty = cell('difficulty').toLowerCase();
    const before = errors.length;
    let item: ContentItem;

    if (config.kind === 'mcq' || config.kind === 'tf') {
      const prompt = cell(config.kind === 'mcq' ? 'prompt' : 'statement');
      if (usedPrompts.has(norm(prompt))) {
        errors.push(`${at}: duplicate prompt "${prompt}"`);
        continue;
      }
      if (!['easy', 'medium', 'hard'].includes(difficulty)) {
        errors.push(`${at}: difficulty must be easy, medium or hard`);
        continue;
      }
      const id = nextId?.(difficulty) ?? '';
      if (config.kind === 'mcq') {
        const category = cell('category');
        const allowed = config.rules.categories;
        if (allowed && !allowed.includes(category)) {
          errors.push(`${at}: category "${category}" is not one of: ${allowed.join(', ')}`);
          continue;
        }
        item = {
          id,
          category,
          type: 'mcq',
          difficulty: difficulty as McqItem['difficulty'],
          prompt,
          options: ['correct', 'wrong1', 'wrong2', 'wrong3'].map((c, k) => ({
            id: 'abcd'[k]!,
            label: cell(c),
          })),
          correct: 'a',
          explanation: cell('explanation'),
          ...meta,
        };
      } else {
        const answer = cell('answer').toLowerCase();
        if (answer !== 'true' && answer !== 'false') {
          errors.push(`${at}: answer must be true or false`);
          continue;
        }
        item = {
          id,
          category: cell('category') || 'true-or-false',
          difficulty: difficulty as TfItem['difficulty'],
          prompt,
          answer: answer === 'true',
          explanation: cell('explanation'),
          ...meta,
        };
      }
      usedPrompts.add(norm(prompt));
    } else if (config.kind === 'odd') {
      const category = cell('category');
      const allowed = config.rules.categories;
      if (allowed && !allowed.includes(category)) {
        errors.push(`${at}: category "${category}" is not one of: ${allowed.join(', ')}`);
        continue;
      }
      if (!['easy', 'medium', 'hard'].includes(difficulty)) {
        errors.push(`${at}: difficulty must be easy, medium or hard`);
        continue;
      }
      const items = ['item1', 'item2', 'item3', 'item4', 'item5', 'item6']
        .map(cell)
        .filter((c) => c !== '');
      const odd = items.find((i) => norm(i) === norm(cell('odd')));
      if (!odd) {
        errors.push(`${at}: "odd" must match one of the items`);
        continue;
      }
      if (usedSets.has(setKey(items))) {
        errors.push(`${at}: this set of items already exists`);
        continue;
      }
      usedSets.add(setKey(items));
      item = {
        id: nextId?.(difficulty) ?? '',
        category,
        difficulty: difficulty as OddItem['difficulty'],
        items,
        odd,
        explanation: cell('explanation'),
        ...meta,
      };
    } else if (config.kind === 'word') {
      const category = cell('category');
      const allowed = config.rules.categories;
      if (allowed && !allowed.includes(category)) {
        errors.push(`${at}: category "${category}" is not one of: ${allowed.join(', ')}`);
        continue;
      }
      if (!['easy', 'medium', 'hard'].includes(difficulty)) {
        errors.push(`${at}: difficulty must be easy, medium or hard`);
        continue;
      }
      const word = cell('word').toLowerCase();
      if (usedWords.has(word)) {
        errors.push(`${at}: the word "${word}" already exists`);
        continue;
      }
      usedWords.add(word);
      const accepted = cell('accepted')
        .split('|')
        .map((a) => a.trim().toLowerCase())
        .filter(Boolean);
      item = {
        id: nextId?.(difficulty) ?? '',
        category,
        difficulty: difficulty as WordItem['difficulty'],
        word,
        ...(cell('clue') ? { clue: cell('clue') } : {}),
        ...(accepted.length ? { acceptedAnswers: accepted } : {}),
        ...meta,
      };
    } else if (config.kind === 'prompt') {
      // Phase 14: party words. Banned words and per-game coverage are checked after the import.
      const text = cell('text');
      const category = cell('category');
      if (!['easy', 'medium', 'hard'].includes(difficulty)) {
        errors.push(`${at}: difficulty must be easy, medium or hard`);
        continue;
      }
      if (usedTexts.has(norm(text))) {
        errors.push(`${at}: duplicate word "${text}"`);
        continue;
      }
      usedTexts.add(norm(text));
      item = {
        id: nextId?.(difficulty) ?? '',
        category,
        difficulty: difficulty as PromptItem['difficulty'],
        text,
        ...meta,
      };
    } else if (config.kind === 'flag') {
      const code = cell('code').toLowerCase();
      if (flagCodes.has(code)) {
        errors.push(`${at}: country "${code}" already exists`);
        continue;
      }
      flagCodes.add(code);
      item = {
        id: `flag-${code}`,
        code,
        name: cell('name'),
        continent: cell('continent') as never,
        difficulty: difficulty as never,
        fact: cell('fact'),
        ...meta,
      };
    } else {
      const code = cell('code').toLowerCase();
      if (!flagCodes.has(code)) {
        errors.push(`${at}: unknown country "${code}" (add it to flag-challenge first)`);
        continue;
      }
      item = {
        id: `guess-${code}`,
        code,
        difficulty: difficulty as never,
        clues: [cell('clue1'), cell('clue2'), cell('clue3'), cell('clue4')],
        acceptedAnswers: cell('aliases')
          .split('|')
          .map((a) => a.trim())
          .filter(Boolean),
        ...meta,
      };
    }

    if (usedIds.has(item.id)) {
      errors.push(`${at}: id "${item.id}" already exists`);
      continue;
    }
    // Per-row schema and question checks, so problems carry the CSV line number.
    const shape = parseContentFile(
      { schema: CONTENT_SCHEMA_VERSION, bank: bankId, items: [item] },
      at,
      config.kind,
      bankId,
    );
    errors.push(...shape.errors.map((e) => e.replace(/^line \d+: item "[^"]*": /, `${at}: `)));
    if (
      shape.errors.length === 0 &&
      (config.kind === 'mcq' || config.kind === 'tf' || config.kind === 'odd')
    ) {
      const loaded = [{ path: at, file: { schema: 1, bank: bankId, items: [item] } }] as never;
      const build = { mcq: mcqEntries, tf: tfEntries, odd: oddEntries }[config.kind];
      const entry = build(bankId, loaded);
      errors.push(...validateQuestions(entry.map((e) => e.question)).map((e) => `${at}: ${e}`));
    }
    if (errors.length === before) {
      usedIds.add(item.id);
      added.push({ item, line: row.line });
    }
  }
  if (errors.length) return fail(errors);

  // Place the items into files and validate the whole content set before anything is written.
  const next = new Map<string, ContentFile>(
    existing.map((f) => [f.path, structuredClone(f.data) as ContentFile]),
  );
  const touched = new Set<string>();
  for (const { item } of added) {
    const dir = `content/${bankId}`;
    const fileName =
      config.kind === 'mcq' ||
      config.kind === 'odd' ||
      config.kind === 'word' ||
      config.kind === 'prompt'
        ? `${slug((item as McqItem | OddItem | WordItem | PromptItem).category)}.json` : (config.defaultFile ?? 'items.json');
    const path = `${dir}/${fileName}`;
    const target = next.get(path) ?? { schema: CONTENT_SCHEMA_VERSION, bank: bankId, items: [] };
    target.items.push(item);
    next.set(path, target);
    touched.add(path);
  }
  const rawAfter = [...next].map(([path, data]) => ({ path, data }));
  const check = checkContent(rawAfter, { today: options.today });
  if (check.errors.length) return fail(check.errors.map((e) => `after import: ${e}`));
  const changes = [...touched].sort().map((path) => {
    const data = next.get(path)!;
    if (config.order === 'id') sortItems(data);
    return { path, data };
  });
  return { errors: [], changes, added: added.length };
}

const RANK: Record<string, number> = { easy: 0, medium: 1, hard: 2 };

function sortItems(file: ContentFile): void {
  file.items.sort(
    (a, b) =>
      (RANK[a.difficulty] ?? 0) - (RANK[b.difficulty] ?? 0) ||
      a.id.localeCompare(b.id, 'en', { numeric: true }),
  );
}
