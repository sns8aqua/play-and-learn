import type { Question } from '@/core/questions/types';
import type { ContentEntry } from './build';
import type { LoadedFile, MixedItem } from './schema';

/** One question from a mixed-bank item: explicit options for mcq, generated True/False for tf. */
function mixedQuestion(item: MixedItem): Question {
  const base = {
    id: item.id,
    category: item.category,
    difficulty: item.difficulty,
    prompt: item.prompt,
    explanation: item.explanation,
  };
  if (item.type === 'tf') {
    return {
      ...base,
      type: 'tf',
      options: [
        { id: 'true', label: 'True' },
        { id: 'false', label: 'False' },
      ],
      correct: item.answer ? 'true' : 'false',
    };
  }
  return {
    ...base,
    type: 'mcq',
    options: item.options.map((o) => ({ id: o.id, label: o.label })),
    correct: item.correct,
    ...(item.hints?.length ? { hints: [...item.hints] } : {}),
  };
}

export function mixedEntries(bank: string, files: readonly LoadedFile<MixedItem>[]): ContentEntry[] {
  return files.flatMap(({ path, file }) =>
    file.items.map((item) => ({
      bank,
      file: path,
      question: mixedQuestion(item),
      review: item.review,
      volatile: item.volatile,
      ...(item.recheckBy ? { recheckBy: item.recheckBy } : {}),
    })),
  );
}
