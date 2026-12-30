// Content lives in content/continents-quiz/*.json; see docs/CONTENT.md.
import type { Question } from '@/core/questions/types';
import type { Rng } from '@/core/types';
import { continentById, continentOptions } from '../../content/continentBuild';
import { CONTINENT_QUESTIONS } from '../../content/continentsQuiz';

export { CONTINENT_QUESTIONS };
export { CONTINENT_CATEGORIES } from '../../content/banks';

/** Picks three fresh wrong continents (and a new order) each time a question is asked. */
export function freshenContinent(question: Question, rng: Rng): Question {
  const answer = continentById(String(question.correct));
  return answer ? { ...question, options: continentOptions(answer, rng) } : question;
}
