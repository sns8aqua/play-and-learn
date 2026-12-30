import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/** Two fleets: the classic game and a short one for small screens and young players. */
export type FleetId = 'classic' | 'short';

export interface ShipSpec {
  name: string;
  length: number;
}

export interface Fleet {
  id: FleetId;
  label: string;
  /** Board side in cells. */
  size: number;
  ships: readonly ShipSpec[];
  /** Kept on the outcome so "fewest shots" bests never mix board sizes. */
  variant: string;
}

export const FLEETS: Record<FleetId, Fleet> = {
  classic: {
    id: 'classic',
    label: 'Classic',
    size: 10,
    variant: '10x10',
    ships: [
      { name: 'Carrier', length: 5 },
      { name: 'Battleship', length: 4 },
      { name: 'Cruiser', length: 3 },
      { name: 'Submarine', length: 3 },
      { name: 'Destroyer', length: 2 },
    ],
  },
  short: {
    id: 'short',
    label: 'Short',
    size: 6,
    variant: '6x6',
    ships: [
      { name: 'Cruiser', length: 3 },
      { name: 'Destroyer', length: 2 },
      { name: 'Patrol boat', length: 2 },
    ],
  },
};

export interface Placement {
  row: number;
  col: number;
  vertical: boolean;
}

export interface Shot {
  row: number;
  col: number;
  hit: boolean;
  /** Index of the ship this shot sank, if it did. */
  sunk: number | null;
}

export interface BattleshipState {
  order: [string, string];
  phase: 'fleet' | 'place' | 'battle';
  fleet: FleetId | null;
  /** Each player's own ships by ship index (null = not placed yet). Never shown to the other. */
  fleets: Record<string, (Placement | null)[]>;
  ready: Record<string, boolean>;
  /** Shots fired by each player at the other one. */
  shots: Record<string, Shot[]>;
  /** Index into `order` of the player placing or firing. */
  turn: 0 | 1;
  /** True while the device changes hands: nothing private may be shown. */
  covered: boolean;
  /** This turn's shot, shown to the shooter until they end the turn. */
  fired: Shot | null;
  winnerId: string | null;
  finished: boolean;
}

export type BattleshipAction =
  | { type: 'chooseFleet'; fleet: FleetId }
  | { type: 'reveal' }
  | { type: 'place'; ship: number; row: number; col: number; vertical: boolean }
  | { type: 'autoPlace' }
  | { type: 'clearFleet' }
  | { type: 'confirmFleet' }
  | { type: 'fire'; row: number; col: number }
  | { type: 'endTurn' };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): BattleshipState {
  if (ctx.players.length !== 2) throw new RangeError('Battleship needs exactly 2 players');
  const [a, b] = ctx.players.map((p) => p.id) as [string, string];
  return {
    order: [a, b],
    phase: 'fleet',
    fleet: null,
    fleets: { [a]: [], [b]: [] },
    ready: { [a]: false, [b]: false },
    shots: { [a]: [], [b]: [] },
    turn: 0,
    covered: false,
    fired: null,
    winnerId: null,
    finished: false,
  };
}

export const coord = (row: number, col: number) => `${String.fromCharCode(65 + col)}${row + 1}`;

/** Cells (row-major indexes) a ship covers, or null when it does not fit on the board. */
export function shipCells(p: Placement, length: number, size: number): number[] | null {
  const { row, col, vertical } = p;
  if (![row, col].every((v) => Number.isInteger(v) && v >= 0 && v < size)) return null;
  const endRow = vertical ? row + length - 1 : row;
  const endCol = vertical ? col : col + length - 1;
  if (endRow >= size || endCol >= size) return null;
  return Array.from({ length }, (_, k) =>
    vertical ? (row + k) * size + col : row * size + col + k,
  );
}

/** Can ship `ship` go at `p` without leaving the board or overlapping another placed ship? */
export function canPlace(
  placed: readonly (Placement | null)[],
  fleet: Fleet,
  ship: number,
  p: Placement,
): boolean {
  const spec = fleet.ships[ship];
  if (!spec) return false;
  const cells = shipCells(p, spec.length, fleet.size);
  if (!cells) return false;
  const taken = new Set(
    placed.flatMap((q, i) =>
      q && i !== ship ? (shipCells(q, fleet.ships[i]!.length, fleet.size) ?? []) : [],
    ),
  );
  return cells.every((c) => !taken.has(c));
}

/** A random legal fleet from the seeded rng (longest ships first, so it always fits). */
export function randomFleet(fleet: Fleet, rng: Rng): Placement[] {
  const placed: (Placement | null)[] = fleet.ships.map(() => null);
  const byLength = fleet.ships
    .map((s, i) => ({ i, length: s.length }))
    .sort((a, b) => b.length - a.length || a.i - b.i);
  for (const { i } of byLength) {
    const options: Placement[] = [];
    for (let row = 0; row < fleet.size; row++)
      for (let col = 0; col < fleet.size; col++)
        for (const vertical of [false, true])
          if (canPlace(placed, fleet, i, { row, col, vertical }))
            options.push({ row, col, vertical });
    placed[i] = rng.pick(options);
  }
  return placed as Placement[];
}

const other = (t: 0 | 1): 0 | 1 => (t === 0 ? 1 : 0);
const fleetOf = (s: BattleshipState): Fleet | null => (s.fleet ? FLEETS[s.fleet] : null);

/** Cells of every ship of `playerId`, by ship index. */
export function fleetCells(s: BattleshipState, playerId: string): number[][] {
  const fleet = fleetOf(s);
  if (!fleet) return [];
  return (s.fleets[playerId] ?? []).map((p, i) =>
    p ? (shipCells(p, fleet.ships[i]!.length, fleet.size) ?? []) : [],
  );
}

function place(s: BattleshipState, a: Extract<BattleshipAction, { type: 'place' }>) {
  const fleet = fleetOf(s)!;
  const me = s.order[s.turn];
  const placed = s.fleets[me]!;
  const p: Placement = { row: a.row, col: a.col, vertical: a.vertical === true };
  if (!Number.isInteger(a.ship) || !canPlace(placed, fleet, a.ship, p)) return s;
  const next = fleet.ships.map((_, i) => (i === a.ship ? p : (placed[i] ?? null)));
  return { ...s, fleets: { ...s.fleets, [me]: next } };
}

function confirm(s: BattleshipState): BattleshipState {
  const fleet = fleetOf(s)!;
  const me = s.order[s.turn];
  const placed = s.fleets[me]!;
  if (placed.length !== fleet.ships.length || placed.some((p) => !p)) return s;
  const ready = { ...s.ready, [me]: true };
  const bothReady = s.order.every((id) => ready[id]);
  return bothReady
    ? { ...s, ready, phase: 'battle', turn: 0, covered: true }
    : { ...s, ready, turn: other(s.turn), covered: true };
}

function fire(s: BattleshipState, row: number, col: number): BattleshipState {
  const fleet = fleetOf(s)!;
  if (s.fired || ![row, col].every((v) => Number.isInteger(v) && v >= 0 && v < fleet.size))
    return s;
  const me = s.order[s.turn];
  const them = s.order[other(s.turn)];
  const mine = s.shots[me]!;
  if (mine.some((x) => x.row === row && x.col === col)) return s; // repeated cell: ignored
  const cell = row * fleet.size + col;
  const ships = fleetCells(s, them);
  const hitShip = ships.findIndex((cells) => cells.includes(cell));
  const hits = new Set([...mine.filter((x) => x.hit).map((x) => x.row * fleet.size + x.col), cell]);
  const sunk = hitShip >= 0 && ships[hitShip]!.every((c) => hits.has(c)) ? hitShip : null;
  const shot: Shot = { row, col, hit: hitShip >= 0, sunk };
  const shots = { ...s.shots, [me]: [...mine, shot] };
  const allSunk = ships.every((cells) => cells.every((c) => hits.has(c)));
  if (allSunk) return { ...s, shots, fired: shot, winnerId: me, finished: true };
  return { ...s, shots, fired: shot };
}

export function reducer(
  s: BattleshipState,
  action: BattleshipAction,
  ctx: { rng: Rng },
): BattleshipState {
  if (s.finished) return s;
  if (s.phase === 'fleet') {
    if (action.type !== 'chooseFleet' || !(action.fleet in FLEETS)) return s;
    const ships = FLEETS[action.fleet].ships.map(() => null);
    return {
      ...s,
      phase: 'place',
      fleet: action.fleet,
      fleets: Object.fromEntries(s.order.map((id) => [id, ships])),
      covered: true,
    };
  }
  if (action.type === 'reveal') return s.covered ? { ...s, covered: false } : s;
  if (s.covered) return s; // nothing happens while the device changes hands
  const me = s.order[s.turn];
  if (s.phase === 'place') {
    switch (action.type) {
      case 'place':
        return place(s, action);
      case 'autoPlace':
        return { ...s, fleets: { ...s.fleets, [me]: randomFleet(fleetOf(s)!, ctx.rng) } };
      case 'clearFleet':
        return { ...s, fleets: { ...s.fleets, [me]: fleetOf(s)!.ships.map(() => null) } };
      case 'confirmFleet':
        return confirm(s);
      default:
        return s;
    }
  }
  if (action.type === 'fire') return fire(s, action.row, action.col);
  if (action.type === 'endTurn' && s.fired)
    return { ...s, fired: null, turn: other(s.turn), covered: true };
  return s;
}

export const selectCurrentPlayerId = (s: BattleshipState): string | null =>
  s.finished ? null : s.order[s.turn];

/** Ships each player has sunk (public: every sinking is announced). */
export const selectScores = (s: BattleshipState): Record<string, number> =>
  Object.fromEntries(s.order.map((id) => [id, s.shots[id]!.filter((x) => x.sunk !== null).length]));

export function selectResult(s: BattleshipState): GameOutcome | null {
  if (!s.finished || !s.winnerId) return null;
  return {
    winnerIds: [s.winnerId],
    scores: selectScores(s),
    // Only the winner finished, so only the winner gets a "fewest shots" value.
    metricLabel: 'Shots',
    metrics: { [s.winnerId]: s.shots[s.winnerId]!.length },
    lowerIsBetter: true,
    variant: fleetOf(s)!.variant,
  };
}

// ---- What a player may see. The view renders only these, never `fleets` of the opponent. ----

export type TargetCell = 'unknown' | 'miss' | 'hit' | 'sunk';

export interface TargetView {
  size: number;
  /** By cell index: what `viewerId` knows about the opponent's board. */
  cells: TargetCell[];
  /** Ships the viewer has sunk (they are revealed); unsunk ships never appear here. */
  sunk: { name: string; cells: number[] }[];
}

/** The opponent's board as `viewerId` knows it from their own shots. */
export function selectTargetView(s: BattleshipState, viewerId: string): TargetView {
  const fleet = fleetOf(s)!;
  const them = s.order.find((id) => id !== viewerId)!;
  const ships = fleetCells(s, them);
  const cells: TargetCell[] = Array<TargetCell>(fleet.size * fleet.size).fill('unknown');
  const sunk: TargetView['sunk'] = [];
  for (const shot of s.shots[viewerId] ?? []) {
    cells[shot.row * fleet.size + shot.col] = shot.hit ? 'hit' : 'miss';
    if (shot.sunk !== null) {
      const sunkCells = ships[shot.sunk]!;
      sunkCells.forEach((c) => (cells[c] = 'sunk'));
      sunk.push({ name: fleet.ships[shot.sunk]!.name, cells: sunkCells });
    }
  }
  return { size: fleet.size, cells, sunk };
}

export interface OwnView {
  size: number;
  ships: { name: string; length: number; cells: number[]; sunk: boolean }[];
  /** Cell index -> what the opponent's shot there did. */
  incoming: Record<number, 'hit' | 'miss'>;
}

/** `playerId`'s own fleet with the opponent's shots on it. */
export function selectOwnView(s: BattleshipState, playerId: string): OwnView {
  const fleet = fleetOf(s)!;
  const them = s.order.find((id) => id !== playerId)!;
  const incoming: OwnView['incoming'] = {};
  for (const shot of s.shots[them] ?? [])
    incoming[shot.row * fleet.size + shot.col] = shot.hit ? 'hit' : 'miss';
  const ships = fleetCells(s, playerId).map((cells, i) => ({
    ...fleet.ships[i]!,
    cells,
    sunk: cells.length > 0 && cells.every((c) => incoming[c] === 'hit'),
  }));
  return { size: fleet.size, ships, incoming };
}
