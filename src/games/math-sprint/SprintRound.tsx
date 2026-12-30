import { useCallback, useEffect } from 'react';
import { CheckCircle2, SkipForward, XCircle } from 'lucide-react';
import { GameTimer } from '@/components/quiz/GameTimer';
import type { Player } from '@/core/types';
import { useSound } from '@/platform/sound/useSound';
import { AnswerForm } from './AnswerForm';
import type { LastAnswer, MathAction, MathState } from './engine';

interface Props {
  state: MathState;
  player: Player;
  paused: boolean;
  act: (action: MathAction) => void;
}

const FEEDBACK: Record<
  LastAnswer['result'],
  { label: string; Icon: typeof CheckCircle2; tone: string }
> = {
  correct: { label: 'Correct!', Icon: CheckCircle2, tone: 'text-green-700' },
  wrong: { label: 'Not quite.', Icon: XCircle, tone: 'text-amber-700' },
  skipped: { label: 'Skipped.', Icon: SkipForward, tone: 'text-muted' },
};

const said = (last: LastAnswer) =>
  `${FEEDBACK[last.result].label} ${last.problem.spoken} is ${last.problem.answer}.`;

/** One player's timed round: countdown, the current sum, the answer box and quick feedback. */
export function SprintRound({ state, player, paused, act }: Props) {
  const { play } = useSound();
  const { problem, last } = state;
  const tally = state.tally[player.id]!;
  const onExpire = useCallback(() => act({ type: 'expire' }), [act]);
  useEffect(() => {
    // The answer key press is the user gesture; skips stay silent.
    if (last && last.result !== 'skipped')
      play(last.result === 'correct' ? 'correct' : 'incorrect');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per answer, not when volume changes
  }, [last]);
  if (!problem) return null;
  const feedback = last ? FEEDBACK[last.result] : null;
  return (
    <section aria-label="Sprint round" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <GameTimer
          seconds={state.roundSeconds[player.id]!}
          resetKey={state.turn}
          paused={paused}
          onExpire={onExpire}
        />
        <p className="font-display text-xl font-bold">Correct: {tally.correct}</p>
      </div>
      <p className="sr-only" aria-live="polite">
        {last ? said(last) : 'Go!'} Next: {problem.spoken}.
      </p>
      <h2 aria-label={`${problem.spoken}, equals?`} className="font-display text-5xl font-bold">
        {problem.text} = ?
      </h2>
      <AnswerForm
        onAnswer={(text) => act({ type: 'answer', text })}
        onSkip={() => act({ type: 'skip' })}
      />
      {last && feedback && (
        <p
          aria-hidden="true"
          data-testid="sprint-feedback"
          className={`flex items-center gap-2 text-lg font-bold ${feedback.tone}`}
        >
          <feedback.Icon aria-hidden /> {feedback.label} {last.problem.text} = {last.problem.answer}
        </p>
      )}
    </section>
  );
}
