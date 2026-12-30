import { useEffect, useRef, type CSSProperties } from 'react';
import type { GameViewProps } from '@/core/types';
import { useSound } from '@/platform/sound/useSound';
import { isResolving, type MemAction, type MemState } from './engine';
import { MemCard } from './MemCard';
import { SizePicker } from './SizePicker';

/** How long a mismatch stays visible so players can remember it. */
const MISMATCH_MS = 1200;

export function MemView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<MemState, MemAction>) {
  const mover = players.find((p) => p.id === currentPlayerId);
  const resolving = isResolving(state);
  const { play } = useSound();
  const lastSeen = useRef(state.last);
  useEffect(() => {
    if (state.last === lastSeen.current) return;
    lastSeen.current = state.last;
    if (state.last) play(state.last.matched ? 'correct' : 'incorrect');
  }, [state.last, play]);

  useEffect(() => {
    if (!resolving || !mover) return;
    const timer = setTimeout(() => dispatch(mover.id, { type: 'resolve' }), MISMATCH_MS);
    return () => clearTimeout(timer);
  }, [resolving, mover, dispatch]);

  if (state.phase === 'size' || !state.size) {
    return (
      <SizePicker
        playerName={mover?.name ?? null}
        onPick={(size) => mover && dispatch(mover.id, { type: 'chooseSize', size })}
      />
    );
  }

  const who = players.find((p) => p.id === state.last?.playerId);
  const byId = new Map(players.map((p) => [p.id, p]));
  const message =
    !state.last || !who
      ? 'Flip two cards. A match lets you go again.'
      : state.last.matched
        ? `${who.name} found a pair and goes again!`
        : `No match. Remember these cards!`;

  return (
    <div
      className="mx-auto flex w-full max-w-xl flex-col gap-3 short:max-w-[calc((100dvh-6rem)*var(--grid-ratio))]"
      style={{ '--grid-ratio': state.size.cols / state.size.rows } as CSSProperties}
    >
      <p aria-live="polite" className="min-h-6 text-center font-bold text-slate-700">
        {message}
      </p>
      <div
        role="group"
        aria-label="Memory cards"
        className="grid gap-1.5 sm:gap-2"
        style={{ gridTemplateColumns: `repeat(${state.size.cols}, minmax(0, 1fr))` }}
      >
        {state.cards.map((card, i) => {
          const owner = card.matchedBy ? byId.get(card.matchedBy) : undefined;
          return (
            <MemCard
              key={i}
              index={i}
              symbol={card.symbol}
              faceUp={state.faceUp.includes(i)}
              matchedBy={owner?.name ?? null}
              matchedColour={owner?.colour ?? null}
              disabled={!mover || resolving || card.matchedBy !== null || state.faceUp.includes(i)}
              onFlip={() => {
                if (!mover) return;
                if (!state.faceUp.length) play('tap');
                dispatch(mover.id, { type: 'flip', index: i });
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
