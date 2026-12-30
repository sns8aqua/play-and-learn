import { Circle, Flame, X } from 'lucide-react';
import type { GridCell } from './Grid';
import { coord, type OwnView, type TargetView } from './engine';

// Every state has an icon as well as a colour: water (plain), ship (grey block), miss (dot),
// hit (flame), sunk (cross).
const WATER = 'bg-sky-100';
const SHIP = 'bg-slate-500';
const MISS = <Circle aria-hidden className="size-2.5 fill-slate-500 text-slate-500" />;
const HIT = <Flame aria-hidden className="size-4/5 max-h-6 fill-amber-300 text-red-700" />;
const SUNK = <X aria-hidden strokeWidth={3} className="size-4/5 max-h-6 text-white" />;

const at = (i: number, size: number) => coord(Math.floor(i / size), i % size);

/** My own board: ships, and where the other player has fired. */
export function ownCells(
  view: OwnView,
  options: { enabled: boolean } = { enabled: false },
): GridCell[] {
  const shipAt = new Map<number, OwnView['ships'][number]>();
  for (const ship of view.ships) for (const c of ship.cells) shipAt.set(c, ship);
  return Array.from({ length: view.size * view.size }, (_, i) => {
    const ship = shipAt.get(i);
    const shot = view.incoming[i];
    const where = at(i, view.size);
    if (ship && shot === 'hit')
      return {
        label: `${where}, your ${ship.name}, ${ship.sunk ? 'sunk' : 'hit'}`,
        tone: ship.sunk ? 'bg-slate-800' : 'bg-red-200',
        icon: ship.sunk ? SUNK : HIT,
        enabled: options.enabled,
      };
    if (ship) return { label: `${where}, your ${ship.name}`, tone: SHIP, enabled: options.enabled };
    if (shot === 'miss')
      return {
        label: `${where}, water, missed`,
        tone: WATER,
        icon: MISS,
        enabled: options.enabled,
      };
    return { label: `${where}, water`, tone: WATER, enabled: options.enabled };
  });
}

/** The other player's board as I know it. Unknown cells all look the same, ship or not. */
export function targetCells(view: TargetView, aim: number | null, canFire: boolean): GridCell[] {
  const sunkName = new Map<number, string>();
  for (const s of view.sunk) for (const c of s.cells) sunkName.set(c, s.name);
  return view.cells.map((state, i) => {
    const where = at(i, view.size);
    switch (state) {
      case 'unknown':
        return {
          label: `${where}, not fired at${aim === i ? ', aimed' : ''}`,
          tone: 'bg-white hover:bg-sky-50',
          enabled: canFire,
          selected: aim === i,
        };
      case 'miss':
        return { label: `${where}, miss`, tone: WATER, icon: MISS, enabled: false };
      case 'hit':
        return { label: `${where}, hit`, tone: 'bg-red-200', icon: HIT, enabled: false };
      case 'sunk':
        return {
          label: `${where}, sunk ${sunkName.get(i)}`,
          tone: 'bg-slate-800',
          icon: SUNK,
          enabled: false,
        };
    }
  });
}
