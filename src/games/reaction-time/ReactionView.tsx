import { useCallback, useEffect, useRef } from 'react';
import type { GameViewProps, Player } from '@/core/types';
import { useSound } from '@/platform/sound/useSound';
import {
  ATTEMPTS_PER_PLAYER,
  FALSE_START_PENALTY_MS,
  SLOW_MS,
  averageMs,
  type Attempt,
  type ReactionAction,
  type ReactionState,
} from './engine';
import { ReactionPad } from './ReactionPad';
import { useReactionTiming } from './useReactionTiming';

function describe(attempt: Attempt | null): string {
  if (!attempt) return 'Paused, so that try did not count. Start it again when you are ready.';
  if (attempt.kind === 'hit') return `${attempt.ms} ms! Nice.`;
  if (attempt.kind === 'early')
    return `Too soon! A false start counts as ${FALSE_START_PENALTY_MS} ms.`;
  return `Too slow: counted as ${SLOW_MS} ms.`;
}

const chip = (a: Attempt): string =>
  a.kind === 'hit' ? `${a.ms} ms` : a.kind === 'early' ? 'Too soon' : 'Too slow';

export function ReactionView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<ReactionState, ReactionAction>) {
  const mover = players.find((p) => p.id === currentPlayerId);
  const moverId = mover?.id;
  const act = useCallback(
    (a: ReactionAction) => {
      if (moverId) dispatch(moverId, a);
    },
    [moverId, dispatch],
  );
  const { holding, press } = useReactionTiming(state, act);
  useReactionSounds(state);
  if (!mover) return null;

  const mine = state.attempts[mover.id] ?? [];
  const prev = players.find((p) => p.id === state.last?.playerId);
  const handedOver = prev && prev.id !== mover.id;
  const message = !state.last
    ? `${mover.name}: press Start, wait for GO, then tap as fast as you can.`
    : handedOver
      ? `${prev.name} finished with an average of ${averageMs(state, prev.id)} ms. ${mover.name}, your turn!`
      : describe(state.last.attempt);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <p aria-live="polite" className="min-h-14 text-center text-lg font-bold">
        {message}
      </p>
      <p className="sr-only" aria-live="assertive">
        {state.phase === 'signal' ? 'Go! Tap now!' : ''}
      </p>
      <ReactionPad
        phase={state.phase}
        holding={holding}
        tryNumber={Math.min(mine.length + 1, ATTEMPTS_PER_PLAYER)}
        onTap={press}
      />
      <ol aria-label={`${mover.name}'s tries`} className="flex flex-wrap justify-center gap-2">
        {Array.from({ length: ATTEMPTS_PER_PLAYER }, (_, i) => (
          <li
            key={i}
            className="min-w-20 rounded-xl bg-surface px-3 py-1 text-center font-bold shadow-card"
          >
            {mine[i] ? chip(mine[i]) : `Try ${i + 1}`}
          </li>
        ))}
      </ol>
      <Averages state={state} players={players} />
    </div>
  );
}

function Averages({ state, players }: { state: ReactionState; players: Player[] }) {
  const done = players.filter((p) => (state.attempts[p.id]?.length ?? 0) > 0);
  if (done.length === 0) return null;
  return (
    <ul aria-label="Average times" className="flex flex-wrap justify-center gap-3 text-muted">
      {done.map((p) => (
        <li key={p.id}>
          {p.name}: {averageMs(state, p.id)} ms average
        </li>
      ))}
    </ul>
  );
}

/** Optional cues (sound setting on, after a gesture): a tap at GO, then a result sound. */
function useReactionSounds(state: ReactionState) {
  const { play } = useSound();
  const seen = useRef(state.last?.n ?? 0);
  useEffect(() => {
    if (state.phase === 'signal') play('tap');
  }, [state.phase, play]);
  useEffect(() => {
    const n = state.last?.n ?? 0;
    if (n === seen.current) return;
    seen.current = n;
    const kind = state.last?.attempt?.kind;
    if (kind === 'hit') play('correct');
    else if (kind) play('incorrect');
  }, [state.last, play]);
}
