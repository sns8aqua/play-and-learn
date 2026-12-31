import { Ship } from 'lucide-react';
import type { Player } from '@/core/types';
import { FLEETS, type BattleshipAction, type FleetId } from './engine';

const ORDER: FleetId[] = ['short', 'classic'];

/** First step: the first player picks the board size and fleet for both players. */
export function FleetPicker({
  player,
  dispatch,
}: {
  player: Player;
  dispatch: (playerId: string, action: BattleshipAction) => boolean;
}) {
  return (
    <section aria-label="Choose the fleet" className="mx-auto flex w-full max-w-md flex-col gap-3">
      <h2 className="text-xl font-bold sm:text-2xl">{player.name}, choose the fleet</h2>
      {ORDER.map((id) => {
        const f = FLEETS[id];
        return (
          <button
            key={id}
            type="button"
            onClick={() => dispatch(player.id, { type: 'chooseFleet', fleet: id })}
            className="flex min-h-touch items-center gap-3 rounded-2xl bg-surface p-4 text-left shadow-card ring-2 ring-brand-500 pal-lift hover:bg-brand-50"
          >
            <Ship aria-hidden className="shrink-0 text-brand-700" />
            <span>
              <span className="block text-lg font-bold text-brand-700">
                {f.label}: {f.size} x {f.size}, {f.ships.length} ships
              </span>
              <span className="block text-sm text-muted">
                {f.ships.map((s) => `${s.name} (${s.length})`).join(', ')}
              </span>
            </span>
          </button>
        );
      })}
    </section>
  );
}
