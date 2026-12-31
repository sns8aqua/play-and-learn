import { ArrowLeft, Check, Eye, SkipForward, Timer } from 'lucide-react';
import type { ActingState, ActingWord } from '@/core/party/actingGame';
import type { Player } from '@/core/types';
import { Button } from '../Button';

/** The secret word, shown only to the actor right after the handoff. */
export function SecretWord({
  word,
  actor,
  instructions,
  onStart,
}: {
  word: ActingWord;
  actor: Player;
  instructions: string;
  onStart: () => void;
}) {
  return (
    <section
      aria-label="Your secret word"
      className="mx-auto flex w-full max-w-md flex-col items-center gap-3 rounded-card bg-surface p-6 text-center shadow-pop"
      style={{ borderTop: `8px solid ${actor.colour}` }}
    >
      <Eye aria-hidden size={32} className="text-muted" />
      <p className="text-lg text-muted">
        {actor.name}, your word is ({word.category})
      </p>
      <p className="font-display text-4xl font-bold [overflow-wrap:anywhere]">{word.text}</p>
      <p className="text-muted">{instructions} The word hides when the timer starts.</p>
      <Button autoFocus onClick={onStart}>
        <Timer aria-hidden /> Start the timer
      </Button>
    </section>
  );
}

/** Time left plus the actor's two buttons. Calm: no flashing, colour is not the only cue. */
export function ActingControls({
  timeLeft,
  onGotIt,
  onSkip,
}: {
  timeLeft: number;
  onGotIt: () => void;
  onSkip: () => void;
}) {
  const low = timeLeft <= 10;
  return (
    <div className="flex flex-col items-center gap-3">
      <p
        role="timer"
        aria-label={`${timeLeft} seconds left`}
        className={`inline-flex items-center gap-2 font-display text-2xl font-bold ${low ? 'text-red-700' : ''}`}
      >
        <Timer aria-hidden /> {timeLeft} s left{low ? ' – hurry!' : ''}
      </p>
      <div className="grid w-full grid-cols-2 gap-3">
        <Button className="min-h-16" onClick={onGotIt}>
          <Check aria-hidden /> Got it!
        </Button>
        <Button variant="secondary" className="min-h-16" onClick={onSkip}>
          <SkipForward aria-hidden /> Skip
        </Button>
      </div>
    </div>
  );
}

export function GuesserPicker({
  guessers,
  onPick,
  onBack,
}: {
  guessers: Player[];
  onPick: (playerId: string) => void;
  onBack: () => void;
}) {
  return (
    <section aria-label="Who guessed it?" className="mx-auto flex w-full max-w-md flex-col gap-3">
      <h2 className="text-center text-xl font-bold sm:text-2xl">Who guessed it?</h2>
      <div role="group" aria-label="Guessers" className="grid gap-3 sm:grid-cols-2">
        {guessers.map((g) => (
          <Button key={g.id} variant="secondary" silent onClick={() => onPick(g.id)}>
            <span aria-hidden>{g.avatar}</span> {g.name}
          </Button>
        ))}
      </div>
      <Button variant="secondary" onClick={onBack}>
        <ArrowLeft aria-hidden /> Back, nobody yet
      </Button>
    </section>
  );
}

/** End of a turn: the word is revealed to everyone. */
export function TurnReveal({
  state,
  players,
  onNext,
}: {
  state: ActingState;
  players: Player[];
  onNext: () => void;
}) {
  const name = (id: string | null | undefined) => players.find((p) => p.id === id)?.name ?? '';
  const actor = name(state.order[state.turn]);
  const last = state.last;
  const line =
    last?.outcome === 'guessed'
      ? `${name(last.guesserId)} guessed it! ${actor} and ${name(last.guesserId)} score a point.`
      : last?.outcome === 'timeout'
        ? 'Time is up! No points this turn.'
        : `${actor} skipped. No points this turn.`;
  return (
    <section
      aria-label="Turn result"
      className="mx-auto flex w-full max-w-md flex-col items-center gap-3 rounded-2xl bg-amber-50 p-4 text-center text-slate-900 ring-2 ring-amber-500"
    >
      <p className="text-lg">The word was</p>
      <p className="font-display text-3xl font-bold [overflow-wrap:anywhere]">{state.word?.text}</p>
      <p role="status">{line}</p>
      <Button autoFocus onClick={onNext}>
        {state.turnsTaken >= state.totalTurns ? 'See results' : 'Next player'}
      </Button>
    </section>
  );
}
