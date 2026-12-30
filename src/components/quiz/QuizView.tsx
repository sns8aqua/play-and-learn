import type { ReactNode } from 'react';
import type { QuizAction, QuizState } from '@/core/questions/quizGame';
import type { GameViewProps } from '@/core/types';
import { QuestionCard } from './QuestionCard';

type Props = GameViewProps<QuizState, QuizAction> & {
  renderImage?: (image: string) => ReactNode;
  /** Builds the typed-answer controls for the open question. */
  answerSlot?: (submit: (text: string) => void) => ReactNode;
};

/** Shared turn-based view for quiz games: progress line plus one QuestionCard. */
export function QuizView({
  state,
  players,
  currentPlayerId,
  dispatch,
  renderImage,
  answerSlot,
}: Props) {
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
        renderImage={renderImage}
        answerSlot={answerSlot?.((text) => dispatch(player.id, { type: 'text', text }))}
        onAnswer={(optionId) => dispatch(player.id, { type: 'answer', optionId })}
        onHint={() => dispatch(player.id, { type: 'hint' })}
        onNext={() => dispatch(player.id, { type: 'next' })}
      />
    </div>
  );
}
