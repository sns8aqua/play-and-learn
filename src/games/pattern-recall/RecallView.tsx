import { useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import { Button } from '@/components/Button';
import type { GameViewProps, Player } from '@/core/types';
import { useReduceMotion } from '@/platform/motion/useMotion';
import { useSound } from '@/platform/sound/useSound';
import { TILE_ART } from './art';
import { TILES } from './data/tiles';
import type { RecallAction, RecallState } from './engine';
import { PatternOrder, RecallBoard } from './RecallBoard';
import { SPEED_BY_AGE } from './schedule';
import { usePlayback } from './usePlayback';

function turnOverMessage(state: RecallState, players: Player[]): string {
  const last = state.last;
  const who = players.find((p) => p.id === last?.playerId)?.name;
  if (!last || !who || last.kind === 'round') return '';
  return last.kind === 'perfect'
    ? `Amazing! ${who} repeated all ${last.length} tiles!`
    : `Oops! ${who} remembered ${last.length} in a row.`;
}

function statusMessage(state: RecallState, reduce: boolean): string {
  const n = state.sequence.length;
  const tiles = `${n} ${n === 1 ? 'tile' : 'tiles'}`;
  if (state.phase === 'repeat') return `Your turn: tile ${state.input + 1} of ${n}.`;
  const praise = state.last?.kind === 'round' ? 'Well done! ' : '';
  return reduce
    ? `${praise}Remember the order: ${tiles}. Press "I'm ready" when you have it.`
    : `${praise}Watch the pattern: ${tiles}.`;
}

export function RecallView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<RecallState, RecallAction>) {
  const mover = players.find((p) => p.id === currentPlayerId);
  const reduce = useReduceMotion();
  const { play } = useSound();
  const send = (action: RecallAction) => mover && dispatch(mover.id, action);
  const watching = state.phase === 'watch' && !state.finished;
  const lit = usePlayback({
    active: watching && !reduce,
    round: state.round,
    sequence: state.sequence,
    speed: SPEED_BY_AGE[mover?.ageGroup ?? 'adult'],
    onFlash: () => play('tap'),
    onDone: () => send({ type: 'watched' }),
  });

  const lastSeen = useRef(state.last);
  useEffect(() => {
    if (state.last === lastSeen.current) return;
    lastSeen.current = state.last;
    if (state.last) play(state.last.kind === 'wrong' ? 'incorrect' : 'correct');
  }, [state.last, play]);

  const config = mover ? state.configs[mover.id] : undefined;
  if (!mover || !config) return null;

  if (state.phase === 'ready') {
    return (
      <section aria-label="Get ready" className="mx-auto flex max-w-md flex-col gap-4 text-center">
        <p aria-live="polite" className="min-h-6 text-xl font-bold">
          {turnOverMessage(state, players)}
        </p>
        <h2 className="text-xl font-bold sm:text-2xl">{mover.name}, get ready!</h2>
        <p className="text-muted">
          Watch the tiles light up, then press them in the same order. The pattern starts with{' '}
          {config.start} {config.start === 1 ? 'tile' : 'tiles'} and grows each time you get it
          right. {config.tiles} tiles to choose from.
        </p>
        <Button className="mx-auto" onClick={() => send({ type: 'begin' })}>
          <Play aria-hidden size={20} /> Start my turn
        </Button>
      </section>
    );
  }

  const staticPattern = watching && reduce ? state.sequence : null;
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 short:max-w-[calc(100dvh-10rem)]">
      <p aria-live="polite" className="min-h-6 text-center font-bold text-ink">
        {statusMessage(state, reduce)}
      </p>
      <p aria-live="polite" className="sr-only">
        {lit ? `${lit.step + 1}: ${TILE_ART[TILES[lit.tile]!].name}` : ''}
      </p>
      <RecallBoard
        tiles={config.tiles}
        lit={lit?.tile ?? null}
        staticPattern={staticPattern}
        interactive={state.phase === 'repeat'}
        onPress={(tile) => send({ type: 'press', tile })}
      />
      {staticPattern && (
        <PatternOrder sequence={staticPattern} onReady={() => send({ type: 'watched' })} />
      )}
      <p className="text-center text-muted">
        Best this turn: <span className="font-bold">{state.best[mover.id] ?? 0}</span>
      </p>
    </div>
  );
}
