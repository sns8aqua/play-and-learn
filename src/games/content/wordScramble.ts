import { wordEntries, type ContentEntry } from './build';
import { loadedFiles } from './load';
import type { ContentFile, WordItem } from './schema';

const files = loadedFiles(
  import.meta.glob<ContentFile<WordItem>>('../../../content/word-scramble/*.json', {
    eager: true,
    import: 'default',
  }),
);

const rank = { easy: 0, medium: 1, hard: 2 } as const;
/** Banks split across files are ordered by difficulty, then id. */
export const WORD_ENTRIES: ContentEntry[] = wordEntries('word-scramble', files).sort(
  (a, b) =>
    rank[a.question.difficulty] - rank[b.question.difficulty] ||
    a.question.id.localeCompare(b.question.id, 'en', { numeric: true }),
);
export const WORD_QUESTIONS = WORD_ENTRIES.map((e) => e.question);
