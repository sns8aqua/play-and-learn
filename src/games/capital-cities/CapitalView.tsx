import { QuizView } from '@/components/quiz/QuizView';
import type { GameViewProps } from '@/core/types';
import { isTypedQuestion, type CapitalAction, type CapitalState } from './engine';
import { TypedCapitalCard } from './TypedCapitalCard';

/** Multiple choice on easy and medium; on hard the player types the capital. */
export function CapitalView(props: GameViewProps<CapitalState, CapitalAction>) {
  const { state, players, currentPlayerId, dispatch } = props;
  const cur = state.current;
  const player = players.find((p) => p.id === currentPlayerId);
  if (!cur || !player || !isTypedQuestion(cur.question)) return <QuizView {...props} />;
  const last = state.asked + 1 >= state.totalQuestions;
  return (
    <div className="flex flex-col gap-2">
      <p className="font-bold text-slate-600">
        Question {state.asked + 1} of {state.totalQuestions} · {player.name}&apos;s turn
      </p>
      <TypedCapitalCard
        key={cur.question.id + state.asked}
        question={cur.question}
        playerName={player.name}
        hintsUsed={cur.hintsUsed}
        answer={cur.answer}
        nextLabel={last ? 'See results' : 'Next player'}
        onText={(text) => dispatch(player.id, { type: 'text', text })}
        onHint={() => dispatch(player.id, { type: 'hint' })}
        onNext={() => dispatch(player.id, { type: 'next' })}
      />
    </div>
  );
}
