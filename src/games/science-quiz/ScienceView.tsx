import { QuizView } from '@/components/quiz/QuizView';
import type { GameViewProps } from '@/core/types';
import type { ScienceAction, ScienceState } from './engine';

export function ScienceView(props: GameViewProps<ScienceState, ScienceAction>) {
  return <QuizView {...props} />;
}
