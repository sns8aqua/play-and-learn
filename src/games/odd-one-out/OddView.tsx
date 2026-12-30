import { QuizView } from '@/components/quiz/QuizView';
import type { GameViewProps } from '@/core/types';
import type { OddAction, OddState } from './engine';

export function OddView(props: GameViewProps<OddState, OddAction>) {
  return <QuizView {...props} />;
}
