import type { Question } from '@/core/questions/types';
import type { Rng } from '@/core/types';

/** Shuffles MCQ option order when a question is asked (ids stay attached to their labels). */
export function shuffleOptions(question: Question, rng: Rng): Question {
  return question.type === 'mcq'
    ? { ...question, options: rng.shuffle(question.options) }
    : question;
}
