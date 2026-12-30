import { QuizView } from '@/components/quiz/QuizView';
import type { GameViewProps } from '@/core/types';
import type { TriviaAction, TriviaState } from './engine';

export function TriviaView(props: GameViewProps<TriviaState, TriviaAction>) {
  return <QuizView {...props} />;
}
