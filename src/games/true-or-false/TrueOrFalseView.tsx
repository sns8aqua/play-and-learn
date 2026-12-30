import { QuizView } from '@/components/quiz/QuizView';
import type { GameViewProps } from '@/core/types';
import type { TfAction, TfState } from './engine';

export function TrueOrFalseView(props: GameViewProps<TfState, TfAction>) {
  return <QuizView {...props} />;
}
