import { QuizView } from '@/components/quiz/QuizView';
import { TypedAnswer } from '@/components/quiz/TypedAnswer';
import type { GameViewProps } from '@/core/types';
import type { GuessAction, GuessState } from './engine';

export function GuessView(props: GameViewProps<GuessState, GuessAction>) {
  return <QuizView {...props} answerSlot={(submit) => <TypedAnswer onSubmit={submit} />} />;
}
