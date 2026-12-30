import { mcqEntries, type ContentEntry } from './build';
import { loadedFiles } from './load';
import type { ContentFile, McqItem } from './schema';

const files = loadedFiles(
  import.meta.glob<ContentFile<McqItem>>('../../../content/trivia-battle/*.json', {
    eager: true,
    import: 'default',
  }),
);

const rank = { easy: 0, medium: 1, hard: 2 } as const;
/** Banks split across files are ordered by difficulty, then id. */
export const TRIVIA_ENTRIES: ContentEntry[] = mcqEntries('trivia-battle', files).sort(
  (a, b) =>
    rank[a.question.difficulty] - rank[b.question.difficulty] ||
    a.question.id.localeCompare(b.question.id, 'en', { numeric: true }),
);
export const TRIVIA_QUESTIONS = TRIVIA_ENTRIES.map((e) => e.question);
