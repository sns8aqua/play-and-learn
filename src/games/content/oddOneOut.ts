import { oddEntries, type ContentEntry } from './build';
import { loadedFiles } from './load';
import type { ContentFile, OddItem } from './schema';

const files = loadedFiles(
  import.meta.glob<ContentFile<OddItem>>('../../../content/odd-one-out/*.json', {
    eager: true,
    import: 'default',
  }),
);

const rank = { easy: 0, medium: 1, hard: 2 } as const;
/** Banks split across files are ordered by difficulty, then id. */
export const ODD_ENTRIES: ContentEntry[] = oddEntries('odd-one-out', files).sort(
  (a, b) =>
    rank[a.question.difficulty] - rank[b.question.difficulty] ||
    a.question.id.localeCompare(b.question.id, 'en', { numeric: true }),
);
export const ODD_QUESTIONS = ODD_ENTRIES.map((e) => e.question);
