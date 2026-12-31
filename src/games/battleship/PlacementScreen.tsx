import { useState } from 'react';
import { Check, Eraser, RotateCw, Shuffle } from 'lucide-react';
import { Button } from '@/components/Button';
import type { Player } from '@/core/types';
import { ownCells } from './cellFaces';
import {
  FLEETS,
  canPlace,
  selectOwnView,
  type BattleshipAction,
  type BattleshipState,
} from './engine';
import { Grid } from './Grid';

interface Props {
  state: BattleshipState;
  me: Player;
  dispatch: (playerId: string, action: BattleshipAction) => boolean;
}

/** One player's private fleet placement: pick a ship, turn it, tap where its front goes. */
export function PlacementScreen({ state, me, dispatch }: Props) {
  const fleet = FLEETS[state.fleet!];
  const placed = state.fleets[me.id]!;
  const firstFree = placed.findIndex((p) => !p);
  const [ship, setShip] = useState(Math.max(0, firstFree));
  const [vertical, setVertical] = useState(false);
  const [note, setNote] = useState('');
  const send = (a: BattleshipAction) => dispatch(me.id, a);
  const allPlaced = placed.every(Boolean);

  const pick = (row: number, col: number) => {
    const spec = fleet.ships[ship]!;
    if (!canPlace(placed, fleet, ship, { row, col, vertical })) {
      setNote(`The ${spec.name} does not fit there. Try another square or turn it.`);
      return;
    }
    send({ type: 'place', ship, row, col, vertical });
    setNote(`${spec.name} placed.`);
    const next = placed.findIndex((p, i) => !p && i !== ship);
    if (next >= 0) setShip(next);
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h2 className="text-xl font-bold sm:text-2xl">{me.name}, place your fleet</h2>
      <p className="text-muted">
        Pick a ship, choose across or down, then tap the square for its front end.
      </p>
      <div role="group" aria-label="Ships" className="flex flex-wrap gap-2">
        {fleet.ships.map((s, i) => (
          <button
            key={s.name}
            type="button"
            aria-pressed={i === ship}
            onClick={() => setShip(i)}
            className={`min-h-touch rounded-2xl px-3 font-bold ring-2 ${
              i === ship
                ? 'bg-brand-600 text-white ring-brand-600'
                : 'bg-surface text-brand-700 ring-brand-500'
            }`}
          >
            {s.name} ({s.length}){placed[i] ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setVertical((v) => !v)}>
          <RotateCw aria-hidden /> {vertical ? 'Down' : 'Across'}
        </Button>
        <Button variant="secondary" onClick={() => send({ type: 'autoPlace' })}>
          <Shuffle aria-hidden /> Place my ships for me
        </Button>
        <Button variant="secondary" onClick={() => send({ type: 'clearFleet' })}>
          <Eraser aria-hidden /> Clear
        </Button>
      </div>
      <p aria-live="polite" className="min-h-6 font-bold text-slate-700">
        {note}
      </p>
      <Grid
        title="Your fleet"
        size={fleet.size}
        cells={ownCells(selectOwnView(state, me.id), { enabled: true })}
        onPick={pick}
      />
      <Button disabled={!allPlaced} onClick={() => send({ type: 'confirmFleet' })}>
        <Check aria-hidden /> Done, hide my fleet
      </Button>
    </div>
  );
}
