import { useEffect } from 'react';
import type { GameViewProps } from '@/core/types';
import { ROUND_PAIRS, type MatchAction, type MatchState } from './engine';

/** How long a mismatch stays visible before it turns back by itself. */
const MISS_MS = 1100;

export function MatchView({ state, dispatch, paused }: GameViewProps<MatchState, MatchAction>) {
  const showing = state.up.length === 2;
  useEffect(() => {
    if (!showing || paused) return;
    const t = window.setTimeout(() => dispatch(state.playerId, { type: 'hide' }), MISS_MS);
    return () => window.clearTimeout(t);
  }, [showing, paused, dispatch, state.playerId, state.last?.n]);

  const cols = state.cards.length > 6 ? 4 : 3;
  const message =
    state.last?.kind === 'match'
      ? 'A match! 🎉'
      : state.last?.kind === 'round'
        ? 'Well done! 🦖'
        : state.last?.kind === 'miss'
          ? 'Not the same. Try again!'
          : 'Find the two that are the same.';

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <p
        role="status"
        className="rounded-card bg-surface p-3 text-center text-xl font-bold shadow-card"
      >
        {message}
      </p>
      <p className="text-center text-sm font-bold text-muted">
        Round {Math.min(state.round + 1, ROUND_PAIRS.length)} of {ROUND_PAIRS.length}
      </p>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {state.cards.map((c) => {
          const open = state.up.includes(c.id) || state.matched.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              aria-label={open ? c.face : 'Hidden card'}
              aria-pressed={open}
              onClick={() => dispatch(state.playerId, { type: 'flip', id: c.id })}
              className={`flex aspect-square items-center justify-center rounded-card text-[clamp(2.25rem,13vw,4rem)] leading-none shadow-card active:scale-95 ${
                state.matched.includes(c.id)
                  ? 'bg-lime-200'
                  : open
                    ? 'bg-surface ring-4 ring-brand-500'
                    : 'bg-brand-600'
              }`}
            >
              <span aria-hidden className={open ? '' : 'font-bold text-white'}>
                {open ? c.face : '?'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
