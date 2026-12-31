import 'flag-icons/css/flag-icons.min.css';
import type { GameViewProps } from '@/core/types';
import { QuestionCard } from '@/components/quiz/QuestionCard';
import type { FlagAction, FlagState } from './engine';

function Flag({ code }: { code: string }) {
  return (
    <span
      role="img"
      aria-label="Flag to identify"
      className={`fi fi-${code} rounded-xl shadow-card`}
      // Capped by screen height too, so the four answers stay in view on a phone.
      style={{ width: 'min(20rem, 80vw, 26dvh)', aspectRatio: '4 / 3', display: 'inline-block' }}
    />
  );
}

export function FlagView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<FlagState, FlagAction>) {
  const player = players.find((p) => p.id === currentPlayerId);
  const cur = state.current;
  if (!player || !cur) return null;
  const last = state.asked + 1 >= state.totalQuestions;
  return (
    <div className="flex flex-col gap-2">
      <p className="font-bold text-slate-600">
        Question {state.asked + 1} of {state.totalQuestions} · {player.name}&apos;s turn
      </p>
      <QuestionCard
        key={cur.question.id + state.asked}
        question={cur.question}
        playerName={player.name}
        hintsUsed={cur.hintsUsed}
        answer={cur.answer}
        nextLabel={last ? 'See results' : 'Next player'}
        renderImage={(code) => <Flag code={code} />}
        onAnswer={(optionId) => dispatch(player.id, { type: 'answer', optionId })}
        onHint={() => dispatch(player.id, { type: 'hint' })}
        onNext={() => dispatch(player.id, { type: 'next' })}
      />
    </div>
  );
}
