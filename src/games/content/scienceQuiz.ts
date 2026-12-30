import type { ContentEntry } from './build';
import { loadedFiles } from './load';
import { mixedEntries } from './mixedBuild';
import type { ContentFile, MixedItem } from './schema';

/** Science Quiz content: bundled at build time into the game's lazy chunk. */
const files = loadedFiles(
  import.meta.glob<ContentFile<MixedItem>>('../../../content/science-quiz/*.json', {
    eager: true,
    import: 'default',
  }),
);

const rank = { easy: 0, medium: 1, hard: 2 } as const;
/** Banks split across files are ordered by difficulty, then id. */
export const SCIENCE_ENTRIES: ContentEntry[] = mixedEntries('science-quiz', files).sort(
  (a, b) =>
    rank[a.question.difficulty] - rank[b.question.difficulty] ||
    a.question.id.localeCompare(b.question.id, 'en', { numeric: true }),
);
export const SCIENCE_QUESTIONS = SCIENCE_ENTRIES.map((e) => e.question);
