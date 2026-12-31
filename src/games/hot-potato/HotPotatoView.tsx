import { useEffect, useRef } from 'react';
import { Flame, Send } from 'lucide-react';
import { Button } from '@/components/Button';
import type { GameViewProps, Player } from '@/core/types';
import { useSound } from '@/platform/sound/useSound';
import { useTicker } from '@/platform/timers/useTicker';
import {
  TICK_MS,
  alivePlayers,
  nextAlive,
  type HotPotatoAction,
  type HotPotatoState,
} from './engine';
import { LivesList, PotatoIndicator } from './parts';

function Popped({
  state,
  players,
  onNext,
}: {
  state: HotPotatoState;
  players: Player[];
  onNext: () => void;
}) {
  const loser = players.find((p) => p.id === state.lastLoser);
  const out = loser ? state.lives[loser.id] === 0 : false;
  return (
    <section
      aria-label="The potato went off"
      className="flex flex-col items-center gap-3 rounded-2xl bg-amber-50 p-4 text-center text-slate-900 ring-2 ring-amber-500"
    >
      <h2 className="text-3xl font-bold">Pop!</h2>
      <p role="status" className="text-lg">
        {loser?.name} was holding the potato and {out ? 'is out.' : 'loses a life.'}
      </p>
      <Button autoFocus onClick={onNext}>
        {alivePlayers(state).length <= 1 ? 'See results' : 'Next round'}
      </Button>
    </section>
  );
}

export function HotPotatoView({
  state,
  players,
  dispatch,
  paused = false,
}: GameViewProps<HotPotatoState, HotPotatoAction>) {
  const { play } = useSound();
  const byId = new Map(players.map((p) => [p.id, p]));
  const holder = byId.get(state.order[state.holder]!)!;
  const next = byId.get(state.order[nextAlive(state, state.holder)]!)!;
  const act = (action: HotPotatoAction) => dispatch(holder.id, action);
  useTicker(() => act({ type: 'tick' }), TICK_MS, state.phase === 'burning' && !paused);

  const previous = useRef(state.phase);
  useEffect(() => {
    if (state.phase === 'exploded' && previous.current === 'burning') play('incorrect');
    previous.current = state.phase;
  }, [state.phase, play]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <p className="text-center font-bold text-muted">Round {state.round}</p>
      <LivesList players={state.order.map((id) => byId.get(id)!)} lives={state.lives} />
      {state.phase === 'ready' && (
        <section aria-label="Get ready" className="flex flex-col items-center gap-3 text-center">
          <h2 className="text-xl font-bold sm:text-2xl">{holder.name} starts</h2>
          <p className="text-muted">
            Nobody knows how long the fuse is. Pass the device on quickly!
          </p>
          <Button autoFocus onClick={() => act({ type: 'light' })}>
            <Flame aria-hidden /> Light the fuse
          </Button>
        </section>
      )}
      {state.phase === 'burning' && (
        <section
          aria-label="Pass the potato"
          className="flex flex-col items-center gap-4 text-center"
        >
          <PotatoIndicator />
          <h2 aria-live="polite" className="text-2xl font-bold">
            {holder.name} has the potato!
          </h2>
          <Button
            autoFocus
            className="min-h-20 w-full text-2xl"
            onClick={() => act({ type: 'pass' })}
          >
            <Send aria-hidden /> Pass to {next.name}
          </Button>
        </section>
      )}
      {state.phase === 'exploded' && (
        <Popped state={state} players={players} onNext={() => act({ type: 'next' })} />
      )}
    </div>
  );
}
