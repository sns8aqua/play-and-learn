import 'flag-icons/css/flag-icons.min.css';
import { QuizView } from '@/components/quiz/QuizView';
import type { GameViewProps } from '@/core/types';
import type { ContinentsAction, ContinentsState } from './engine';

/** Country questions show the country's flag (the country is named in the question). */
function Flag({ code }: { code: string }) {
  return (
    <span
      role="img"
      aria-label="Flag of the country in the question"
      className={`fi fi-${code} rounded-xl shadow-card`}
      style={{ width: 'min(14rem, 60vw, 24dvh)', aspectRatio: '4 / 3', display: 'inline-block' }}
    />
  );
}

export function ContinentsView(props: GameViewProps<ContinentsState, ContinentsAction>) {
  return <QuizView {...props} renderImage={(code) => <Flag code={code} />} />;
}
