import type { Difficulty } from '@/core/types';
import { promptEntries, type ContentEntry } from './build';
import { loadedFiles } from './load';
import type { ContentFile, PromptItem } from './schema';

/** Phase 14: the shared party-words bank (Charades and Pictionary). Bundled into their chunks. */
const files = loadedFiles(
  import.meta.glob<ContentFile<PromptItem>>('../../../content/party-words/*.json', {
    eager: true,
    import: 'default',
  }),
);

export interface PartyWord {
  id: string;
  text: string;
  category: string;
  difficulty: Difficulty;
}

const rank = { easy: 0, medium: 1, hard: 2 } as const;
export const PARTY_ENTRIES: ContentEntry[] = promptEntries('party-words', files).sort(
  (a, b) =>
    rank[a.question.difficulty] - rank[b.question.difficulty] ||
    a.question.id.localeCompare(b.question.id, 'en', { numeric: true }),
);
export const PARTY_QUESTIONS = PARTY_ENTRIES.map((e) => e.question);
export const PARTY_WORDS: readonly PartyWord[] = PARTY_QUESTIONS.map((q) => ({
  id: q.id,
  text: q.prompt,
  category: q.category,
  difficulty: q.difficulty,
}));
