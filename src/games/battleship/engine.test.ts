import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Player } from '@/core/types';
import {
  FLEETS,
  canPlace,
  coord,
  createInitialState,
  fleetCells,
  randomFleet,
  reducer,
  selectCurrentPlayerId,
  selectOwnView,
  selectResult,
  selectScores,
  selectTargetView,
  shipCells,
  type BattleshipAction,
  type BattleshipState,
  type FleetId,
  type Placement,
} from './engine';

const p = (id: string): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '13+',
  score: 0,
});
const settings = { difficultyMode: 'individual', sharedDifficulty: 'easy' } as const;
const rng = createRng(1);
const act = (s: BattleshipState, ...actions: BattleshipAction[]) =>
  actions.reduce((st, a) => reducer(st, a, { rng }), s);
const fresh = () => createInitialState({ players: [p('a'), p('b')], settings, rng: createRng(1) });

/** Short fleet, rows 0-2 for both players: Cruiser A1-C1, Destroyer A2-B2, Patrol boat A3-B3. */
const ROWS_FLEET: Placement[] = [0, 1, 2].map((row) => ({ row, col: 0, vertical: false }));

function placeAll(s: BattleshipState, fleet: readonly Placement[]): BattleshipState {
  let st = act(s, { type: 'reveal' });
  fleet.forEach((pl, ship) => (st = act(st, { type: 'place', ship, ...pl })));
  return act(st, { type: 'confirmFleet' });
}

/** Both players placed the short fleet in rows 0-2; battle starts with a, uncovered. */
function battle(fleet: FleetId = 'short'): BattleshipState {
  let s = act(fresh(), { type: 'chooseFleet', fleet });
  const layout =
    fleet === 'short'
      ? ROWS_FLEET
      : FLEETS.classic.ships.map((_, row) => ({ row, col: 0, vertical: false }));
  s = placeAll(s, layout);
  s = placeAll(s, layout);
  return act(s, { type: 'reveal' });
}

const shoot = (s: BattleshipState, row: number, col: number) =>
  act(s, { type: 'fire', row, col }, { type: 'endTurn' }, { type: 'reveal' });

describe('Battleship placement', () => {
  it('offers the classic 10x10 fleet of five and a short 6x6 fleet', () => {
    expect(FLEETS.classic.size).toBe(10);
    expect(FLEETS.classic.ships.map((x) => x.length)).toEqual([5, 4, 3, 3, 2]);
    expect(FLEETS.short.size).toBe(6);
    expect(FLEETS.short.ships.map((x) => x.length)).toEqual([3, 2, 2]);
    expect(coord(0, 0)).toBe('A1');
    expect(coord(9, 9)).toBe('J10');
  });

  it('starts with the first player choosing the fleet, then covers the screen', () => {
    const s = fresh();
    expect(s.phase).toBe('fleet');
    expect(selectCurrentPlayerId(s)).toBe('a');
    expect(act(s, { type: 'fire', row: 0, col: 0 })).toBe(s);
    const placing = act(s, { type: 'chooseFleet', fleet: 'short' });
    expect(placing).toMatchObject({ phase: 'place', fleet: 'short', covered: true });
    expect(act(placing, { type: 'chooseFleet', fleet: 'classic' }).fleet).toBe('short');
    expect(act(s, { type: 'chooseFleet', fleet: 'huge' as FleetId })).toBe(s);
  });

  it('ships must fit on the board and never overlap', () => {
    const f = FLEETS.short;
    expect(shipCells({ row: 0, col: 4, vertical: false }, 3, 6)).toBeNull();
    expect(shipCells({ row: 4, col: 0, vertical: true }, 3, 6)).toBeNull();
    expect(shipCells({ row: 3, col: 5, vertical: true }, 3, 6)).toEqual([23, 29, 35]);
    expect(shipCells({ row: -1, col: 0, vertical: true }, 2, 6)).toBeNull();
    const placed = [{ row: 0, col: 0, vertical: false }, null, null];
    expect(canPlace(placed, f, 1, { row: 0, col: 2, vertical: true })).toBe(false); // overlaps
    expect(canPlace(placed, f, 1, { row: 1, col: 0, vertical: false })).toBe(true); // touching is fine
    expect(canPlace(placed, f, 0, { row: 0, col: 1, vertical: false })).toBe(true); // moves itself
    expect(canPlace(placed, f, 7, { row: 3, col: 3, vertical: false })).toBe(false);
  });

  it('nothing can be placed while covered; invalid placements are ignored', () => {
    const covered = act(fresh(), { type: 'chooseFleet', fleet: 'short' });
    expect(act(covered, { type: 'place', ship: 0, row: 0, col: 0, vertical: false })).toBe(covered);
    const s = act(covered, { type: 'reveal' });
    expect(act(s, { type: 'place', ship: 0, row: 0, col: 5, vertical: false })).toBe(s);
    const one = act(s, { type: 'place', ship: 0, row: 0, col: 0, vertical: false });
    expect(one.fleets.a![0]).toEqual({ row: 0, col: 0, vertical: false });
    expect(act(one, { type: 'place', ship: 1, row: 0, col: 1, vertical: true })).toBe(one);
    expect(act(one, { type: 'confirmFleet' })).toBe(one); // not all ships placed
    expect(act(one, { type: 'clearFleet' }).fleets.a).toEqual([null, null, null]);
  });

  it('"place my ships for me" is legal and seeded', () => {
    for (const id of ['classic', 'short'] as const) {
      const fleet = FLEETS[id];
      for (let seed = 0; seed < 30; seed++) {
        const placed = randomFleet(fleet, createRng(seed));
        const cells = placed.flatMap((pl, i) => shipCells(pl, fleet.ships[i]!.length, fleet.size)!);
        expect(cells).toHaveLength(fleet.ships.reduce((n, x) => n + x.length, 0));
        expect(new Set(cells).size).toBe(cells.length);
      }
      expect(randomFleet(fleet, createRng(4))).toEqual(randomFleet(fleet, createRng(4)));
    }
    const s = act(fresh(), { type: 'chooseFleet', fleet: 'classic' }, { type: 'reveal' });
    const auto = reducer(s, { type: 'autoPlace' }, { rng: createRng(9) });
    expect(auto.fleets.a!.every(Boolean)).toBe(true);
    expect(auto.fleets.b!.every((x) => x === null)).toBe(true);
  });

  it('each player places in turn behind a cover, then the battle starts covered', () => {
    let s = act(fresh(), { type: 'chooseFleet', fleet: 'short' });
    s = placeAll(s, ROWS_FLEET);
    expect(s).toMatchObject({ phase: 'place', covered: true, ready: { a: true, b: false } });
    expect(selectCurrentPlayerId(s)).toBe('b');
    s = placeAll(s, ROWS_FLEET);
    expect(s).toMatchObject({ phase: 'battle', covered: true });
    expect(selectCurrentPlayerId(s)).toBe('a');
  });
});

describe('Battleship battle', () => {
  it('reports a miss, a hit and a sinking, and passes the device after each shot', () => {
    let s = battle();
    s = act(s, { type: 'fire', row: 5, col: 5 });
    expect(s.fired).toEqual({ row: 5, col: 5, hit: false, sunk: null });
    expect(act(s, { type: 'fire', row: 0, col: 0 })).toBe(s); // one shot per turn
    s = act(s, { type: 'endTurn' });
    expect(s.covered).toBe(true);
    expect(selectCurrentPlayerId(s)).toBe('b');
    expect(act(s, { type: 'fire', row: 0, col: 0 })).toBe(s); // covered
    s = act(s, { type: 'reveal' }, { type: 'fire', row: 1, col: 0 });
    expect(s.fired).toEqual({ row: 1, col: 0, hit: true, sunk: null });
    s = act(s, { type: 'endTurn' }, { type: 'reveal' });
    s = shoot(s, 4, 4); // a misses
    s = act(s, { type: 'fire', row: 1, col: 1 }); // b sinks a's Destroyer
    expect(s.fired).toEqual({ row: 1, col: 1, hit: true, sunk: 1 });
    expect(selectScores(s)).toEqual({ a: 0, b: 1 });
  });

  it('a shot at a cell already fired at is ignored', () => {
    let s = shoot(battle(), 3, 3);
    s = shoot(s, 3, 3); // b at the same cell on a's board is fine
    expect(s.shots.b).toHaveLength(1);
    const before = s;
    expect(act(s, { type: 'fire', row: 3, col: 3 })).toBe(before);
    expect(act(s, { type: 'fire', row: 6, col: 0 })).toBe(before);
    expect(act(s, { type: 'fire', row: 0.5, col: 0 })).toBe(before);
    expect(act(s, { type: 'endTurn' })).toBe(before); // nothing fired yet
  });

  it('sinking the whole fleet wins; the winner gets a shots metric per board size', () => {
    let s = battle();
    const targets = fleetCells(s, 'b').flat();
    for (const [i, cell] of targets.entries()) {
      s = act(s, { type: 'fire', row: Math.floor(cell / 6), col: cell % 6 });
      if (i < targets.length - 1)
        s = act(
          s,
          { type: 'endTurn' },
          { type: 'reveal' },
          { type: 'fire', row: 5, col: i % 6 },
          { type: 'endTurn' },
          { type: 'reveal' },
        );
    }
    expect(s.finished).toBe(true);
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(selectResult(s)).toEqual({
      winnerIds: ['a'],
      scores: { a: 3, b: 0 },
      metricLabel: 'Shots',
      metrics: { a: 7 },
      lowerIsBetter: true,
      variant: '6x6',
    });
    expect(act(s, { type: 'fire', row: 5, col: 5 })).toBe(s);
  });

  it('the classic board reports its own variant', () => {
    let s = battle('classic');
    for (const cell of fleetCells(s, 'b').flat()) {
      s = act(s, { type: 'fire', row: Math.floor(cell / 10), col: cell % 10 });
      if (!s.finished)
        s = act(
          s,
          { type: 'endTurn' },
          { type: 'reveal' },
          {
            type: 'fire',
            row: 9 - Math.floor(s.shots.b!.length / 10),
            col: s.shots.b!.length % 10,
          },
          { type: 'endTurn' },
          { type: 'reveal' },
        );
    }
    expect(selectResult(s)!.variant).toBe('10x10');
  });
});

describe('Battleship hidden information (selectors used by the view)', () => {
  it('the target view never shows unsunk ships, only shots and sunk ships', () => {
    let s = battle();
    s = shoot(s, 0, 0); // a hits b's Cruiser at A1
    s = shoot(s, 5, 5); // b misses
    s = act(s, { type: 'fire', row: 1, col: 0 }, { type: 'endTurn' }, { type: 'reveal' });
    s = shoot(s, 5, 4);
    s = act(s, { type: 'fire', row: 1, col: 1 }); // a sinks the Destroyer
    const view = selectTargetView(s, 'a');
    const known = view.cells.flatMap((c, i) => (c === 'unknown' ? [] : [i]));
    expect(known.sort((x, y) => x - y)).toEqual([0, 6, 7]);
    expect(view.cells[0]).toBe('hit');
    expect(view.sunk).toEqual([{ name: 'Destroyer', cells: [6, 7] }]);
    // The rest of the Cruiser (B1, C1) and the whole Patrol boat stay unknown.
    for (const cell of [1, 2, 12, 13]) expect(view.cells[cell]).toBe('unknown');
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/Cruiser|Patrol/);
  });

  it('the own view shows my ships and where the opponent fired', () => {
    let s = battle();
    s = shoot(s, 5, 5);
    s = act(s, { type: 'fire', row: 0, col: 1 }); // b hits a's Cruiser
    const mine = selectOwnView(s, 'a');
    expect(mine.ships.map((x) => x.name)).toEqual(['Cruiser', 'Destroyer', 'Patrol boat']);
    expect(mine.ships[0]!.cells).toEqual([0, 1, 2]);
    expect(mine.incoming).toEqual({ 1: 'hit' });
    expect(mine.ships.every((x) => !x.sunk)).toBe(true);
    // b's own view says nothing about a's fleet.
    expect(selectOwnView(s, 'b').incoming).toEqual({ 35: 'miss' });
  });
});

describe('Battleship rules', () => {
  it('needs exactly two players', () => {
    expect(() => createInitialState({ players: [p('a')], settings, rng })).toThrow();
  });

  it('is deterministic per seed', () => {
    const run = (seed: number) => {
      const r = createRng(seed);
      let s = act(fresh(), { type: 'chooseFleet', fleet: 'classic' });
      for (let k = 0; k < 2; k++) {
        s = reducer(act(s, { type: 'reveal' }), { type: 'autoPlace' }, { rng: r });
        s = act(s, { type: 'confirmFleet' });
      }
      return s.fleets;
    };
    expect(run(5)).toEqual(run(5));
    expect(run(5)).not.toEqual(run(6));
  });
});
