import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { Player, Rng } from '@/core/types';
import {
  FINISH,
  HOME_COLUMNS,
  SAFE_SQUARES,
  START_SQUARE,
  TRACK,
  TRACK_LENGTH,
  trackIndex,
} from './data/board';
import {
  IN_YARD,
  createInitialState,
  movableTokens,
  reducer,
  selectChoices,
  selectCurrentPlayerId,
  selectResult,
  selectScores,
  targetOf,
  type LudoAction,
  type LudoState,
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
const start = (n = 2) =>
  createInitialState({
    players: ['a', 'b', 'c', 'd'].slice(0, n).map(p),
    settings,
    rng: createRng(1),
  });

/** An rng whose dice come from a list (then fall back to a seeded rng). */
function dice(...values: number[]): Rng {
  const base = createRng(99);
  const queue = [...values];
  return {
    ...base,
    int: (max) => (max === 6 && queue.length ? queue.shift()! - 1 : base.int(max)),
  };
}
const act = (s: LudoState, action: LudoAction, rng: Rng = createRng(1)) =>
  reducer(s, action, { rng });
/** Rolls `value` for the player on turn and settles any move it made. */
function rollAndSettle(s: LudoState, value: number): LudoState {
  const r = act(s, { type: 'roll' }, dice(value));
  return r.moving ? act(r, { type: 'settle' }) : r;
}
const withTokens = (s: LudoState, tokens: Record<string, number[]>): LudoState => ({
  ...s,
  tokens: { ...s.tokens, ...tokens },
});

describe('Ludo board', () => {
  it('has a 52-square loop of distinct, neighbouring squares', () => {
    expect(TRACK).toHaveLength(TRACK_LENGTH);
    expect(new Set(TRACK.map(([r, c]) => `${r},${c}`)).size).toBe(TRACK_LENGTH);
    TRACK.forEach(([r, c], i) => {
      const [nr, nc] = TRACK[(i + 1) % TRACK_LENGTH]!;
      expect(Math.abs(nr - r) + Math.abs(nc - c), `square ${i}`).toBeLessThanOrEqual(2);
      expect(Math.max(Math.abs(nr - r), Math.abs(nc - c))).toBe(1);
    });
  });

  it('each home column starts next to the seat’s last track square', () => {
    for (let seat = 0; seat < 4; seat++) {
      const [r, c] = TRACK[trackIndex(seat, 50)]!;
      const [hr, hc] = HOME_COLUMNS[seat]![0]!;
      expect(Math.abs(hr - r) + Math.abs(hc - c)).toBe(1);
    }
  });

  it('marks the four start squares and four stars as safe', () => {
    expect(SAFE_SQUARES).toEqual([0, 8, 13, 21, 26, 34, 39, 47]);
    expect(START_SQUARE).toEqual([0, 13, 26, 39]);
  });
});

describe('Ludo engine', () => {
  it('seats 2, 3 and 4 players (two sit opposite) and rejects other counts', () => {
    expect(start(2).seats).toEqual({ a: 0, b: 2 });
    expect(start(3).seats).toEqual({ a: 0, b: 1, c: 2 });
    expect(start(4).seats).toEqual({ a: 0, b: 1, c: 2, d: 3 });
    for (const n of [1, 5])
      expect(() =>
        createInitialState({
          players: Array.from({ length: n }, (_, i) => p(`p${i}`)),
          settings,
          rng: createRng(1),
        }),
      ).toThrow();
    expect(start(4).tokens.d).toEqual([IN_YARD, IN_YARD, IN_YARD, IN_YARD]);
  });

  it('dice always show 1 to 6 and cover every face', () => {
    const rng = createRng(5);
    const seen = new Set<number>();
    let s = start(2);
    for (let i = 0; i < 300; i++) {
      s = act(s, { type: 'roll' }, rng);
      const roll = s.last?.roll ?? s.rolled;
      if (roll !== null && roll !== undefined) seen.add(roll);
      if (s.moving) s = act(s, { type: 'settle' });
      if (s.rolled !== null) s = act(s, { type: 'move', token: selectChoices(s)[0]! });
      if (s.moving) s = act(s, { type: 'settle' });
      if (s.finished) break;
      for (const v of seen) expect(v >= 1 && v <= 6).toBe(true);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('a token needs a six to leave the yard; other rolls pass the turn', () => {
    let s = act(start(), { type: 'roll' }, dice(5));
    expect(s.last).toEqual({ kind: 'noMove', playerId: 'a', roll: 5 });
    expect(selectCurrentPlayerId(s)).toBe('b');
    s = act(s, { type: 'roll' }, dice(6)); // b: four tokens could leave, so b chooses
    expect(s.rolled).toBe(6);
    expect(selectChoices(s)).toEqual([0, 1, 2, 3]);
    s = act(s, { type: 'move', token: 2 });
    expect(s.tokens.b).toEqual([IN_YARD, IN_YARD, 0, IN_YARD]);
    expect(s.moving?.steps).toEqual([{ kind: 'leave', to: 0 }]);
  });

  it('a six gives another roll; other rolls end the turn after the move settles', () => {
    let s = act(start(), { type: 'roll' }, dice(6));
    s = act(act(s, { type: 'move', token: 0 }), { type: 'settle' });
    expect(selectCurrentPlayerId(s)).toBe('a'); // extra turn
    s = act(s, { type: 'roll' }, dice(4)); // only token 0 can move: played at once
    expect(s.moving).toMatchObject({ token: 0, from: 0, to: 4 });
    expect(s.moving!.steps.map((x) => x.to)).toEqual([1, 2, 3, 4]);
    expect(selectCurrentPlayerId(s)).toBe('a'); // still a's until the move settles
    s = act(s, { type: 'settle' });
    expect(selectCurrentPlayerId(s)).toBe('b');
  });

  it('three sixes in a row end the turn without moving', () => {
    let s = withTokens(start(), { a: [10, IN_YARD, IN_YARD, IN_YARD] });
    for (const v of [6, 6]) {
      s = act(s, { type: 'roll' }, dice(v));
      s = act(act(s, { type: 'move', token: 0 }), { type: 'settle' });
    }
    expect(s.tokens.a![0]).toBe(22);
    expect(s.sixes).toBe(2);
    s = act(s, { type: 'roll' }, dice(6));
    expect(s.last).toEqual({ kind: 'threeSixes', playerId: 'a', roll: 6 });
    expect(s.tokens.a![0]).toBe(22);
    expect(selectCurrentPlayerId(s)).toBe('b');
    expect(s.sixes).toBe(0);
  });

  it('the six count resets on a new turn', () => {
    let s = withTokens(start(), { a: [10, IN_YARD, IN_YARD, IN_YARD] });
    s = act(s, { type: 'roll' }, dice(6));
    s = act(act(s, { type: 'move', token: 0 }), { type: 'settle' });
    s = rollAndSettle(s, 2); // a's turn ends
    s = rollAndSettle(s, 3); // b: nothing out, passes
    expect(s.sixes).toBe(0);
    s = act(s, { type: 'roll' }, dice(6));
    expect(s.sixes).toBe(1);
  });

  it('landing on an opponent sends it home; the capturing token stays', () => {
    // b's token 1 sits on track square 30 (b is seat 2: progress 4). a (seat 0) is on 27.
    let s = withTokens(start(), { a: [27, IN_YARD, IN_YARD, IN_YARD], b: [IN_YARD, 4, 50, 56] });
    expect(trackIndex(2, 4)).toBe(30);
    s = act(s, { type: 'roll' }, dice(3));
    expect(s.moving?.captured).toEqual([{ playerId: 'b', token: 1, from: 4 }]);
    expect(s.tokens.b).toEqual([IN_YARD, IN_YARD, 50, 56]);
    expect(s.tokens.a![0]).toBe(30);
  });

  it('nobody is captured on a safe square (start or star)', () => {
    // b (seat 2) waits on its own start square (track 26) and on a star (track 34 = progress 8).
    const s = withTokens(start(), { a: [23, 31, IN_YARD, IN_YARD], b: [0, 8, IN_YARD, IN_YARD] });
    expect(SAFE_SQUARES).toContain(26);
    expect(SAFE_SQUARES).toContain(34);
    const rolled = act(s, { type: 'roll' }, dice(3));
    for (const token of [0, 1]) {
      const landed = act(rolled, { type: 'move', token }); // onto the start square, then the star
      expect(landed.moving?.captured).toEqual([]);
      expect(landed.tokens.b).toEqual([0, 8, IN_YARD, IN_YARD]);
    }
  });

  it('tokens in a home column cannot be captured, and leaving home never captures', () => {
    // b (seat 2) waits on its start square 26... a token of a leaves onto 0 where b would be.
    const s0 = withTokens(start(), { a: [IN_YARD, IN_YARD, IN_YARD, IN_YARD], b: [26, 52, 0, 0] });
    expect(trackIndex(2, 26)).toBe(0); // b's token 0 on a's start square
    let s = act(s0, { type: 'roll' }, dice(6));
    s = act(s, { type: 'move', token: 0 });
    expect(s.moving?.captured).toEqual([]);
    // b's token 1 is in its home column (progress 52): no track square, never captured.
    expect(s.tokens.b![1]).toBe(52);
  });

  it('needs an exact roll to finish', () => {
    expect(targetOf(53, 3)).toBe(FINISH);
    expect(targetOf(53, 4)).toBeNull();
    expect(targetOf(FINISH, 1)).toBeNull();
    expect(targetOf(IN_YARD, 5)).toBeNull();
    let s = withTokens(start(), { a: [53, FINISH, FINISH, FINISH] });
    s = act(s, { type: 'roll' }, dice(4));
    expect(s.last).toEqual({ kind: 'noMove', playerId: 'a', roll: 4 });
    expect(s.tokens.a![0]).toBe(53);
    expect(movableTokens(s, 'a', 3)).toEqual([0]);
  });

  it('the first player to bring all four tokens home wins', () => {
    let s = withTokens(start(3), { b: [53, FINISH, FINISH, FINISH] });
    s = rollAndSettle(s, 1); // a: nothing can move
    s = act(s, { type: 'roll' }, dice(3));
    expect(selectResult(s)).toBeNull(); // not until the move settles
    s = act(s, { type: 'settle' });
    expect(s.finished).toBe(true);
    expect(selectCurrentPlayerId(s)).toBeNull();
    expect(selectResult(s)).toEqual({ winnerIds: ['b'], scores: { a: 0, b: 4, c: 0 } });
    expect(act(s, { type: 'roll' }, dice(6))).toBe(s);
  });

  it('ignores moves without a roll, with an illegal token, or during a move', () => {
    let s = start();
    expect(act(s, { type: 'move', token: 0 })).toBe(s);
    s = act(withTokens(s, { a: [5, IN_YARD, 54, IN_YARD] }), { type: 'roll' }, dice(6));
    expect(selectChoices(s)).toEqual([0, 1, 3]); // token 2 would overshoot
    for (const token of [2, 7, -1, 0.5]) expect(act(s, { type: 'move', token })).toBe(s);
    expect(act(s, { type: 'roll' }, dice(1))).toBe(s); // must choose first
    s = act(s, { type: 'move', token: 0 });
    expect(act(s, { type: 'roll' }, dice(1))).toBe(s); // still moving
    expect(act(s, { type: 'move', token: 1 })).toBe(s);
    expect(act(start(), { type: 'settle' })).toEqual(start());
  });

  it('scores count finished tokens', () => {
    const s = withTokens(start(), { a: [FINISH, FINISH, 3, IN_YARD] });
    expect(selectScores(s)).toEqual({ a: 2, b: 0 });
  });

  it.each([2, 3, 4])('a %i-player game with random dice ends with one winner', (n) => {
    const rng = createRng(n * 13);
    let s = start(n);
    for (let i = 0; i < 20000 && !s.finished; i++) {
      s = act(s, { type: 'roll' }, rng);
      const choices = selectChoices(s);
      if (choices.length) s = act(s, { type: 'move', token: rng.pick(choices) });
      if (s.moving) s = act(s, { type: 'settle' });
    }
    expect(s.finished).toBe(true);
    expect(selectResult(s)!.winnerIds).toHaveLength(1);
    expect(selectScores(s)[s.winnerId!]).toBe(4);
  });

  it('is deterministic per seed', () => {
    const run = (seed: number) => {
      const rng = createRng(seed);
      let s = start(4);
      for (let i = 0; i < 400 && !s.finished; i++) {
        s = act(s, { type: 'roll' }, rng);
        const choices = selectChoices(s);
        if (choices.length) s = act(s, { type: 'move', token: choices.at(-1)! });
        if (s.moving) s = act(s, { type: 'settle' });
      }
      return s;
    };
    expect(run(3)).toEqual(run(3));
    expect(run(3)).not.toEqual(run(4));
  });
});
