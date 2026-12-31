import { createRng } from '@/core/rng';
import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rules: bubbles float up. Pop the colour that is asked for. ROUNDS rounds, PER_ROUND pops each.
 * Popping another colour is harmless (a gentle wobble, no penalty). The game always ends happily.
 * Solo only: no winner, the score is the number of right pops.
 */
export const COLOURS = ['red', 'blue', 'yellow', 'green', 'pink'] as const;
export type Colour = (typeof COLOURS)[number];
export const ROUNDS = 3;
export const PER_ROUND = 5;
export const BUBBLE_COUNT = 9;
/** At least this many bubbles on screen always have the asked-for colour. */
export const MIN_TARGETS = 4;

export interface BubbleState {
  playerId: string;
  /** Colour asked for in each round. Distinct, seeded. */
  targets: Colour[];
  /** Seed for the floating bubbles (the view's simulation). */
  seed: number;
  round: number;
  /** Right pops in this round. */
  popped: number;
  total: number;
  /** Latest feedback; `n` counts events so the view reacts once. */
  last: { kind: 'pop' | 'oops'; n: number } | null;
  finished: boolean;
}

export type BubbleAction = { type: 'pop'; colour: Colour };

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): BubbleState {
  if (ctx.players.length !== 1) throw new RangeError('Bubble Pop is a one-player game');
  return {
    playerId: ctx.players[0]!.id,
    targets: ctx.rng.shuffle(COLOURS).slice(0, ROUNDS),
    seed: ctx.rng.int(2 ** 31),
    round: 0,
    popped: 0,
    total: 0,
    last: null,
    finished: false,
  };
}

export function reducer(state: BubbleState, action: BubbleAction): BubbleState {
  if (state.finished || action.type !== 'pop') return state;
  const n = (state.last?.n ?? 0) + 1;
  if (action.colour !== state.targets[state.round]) return { ...state, last: { kind: 'oops', n } };
  const total = state.total + 1;
  const popped = state.popped + 1;
  if (popped < PER_ROUND) return { ...state, total, popped, last: { kind: 'pop', n } };
  const round = state.round + 1;
  return { ...state, total, popped: 0, round, last: { kind: 'pop', n }, finished: round >= ROUNDS };
}

export const selectCurrentPlayerId = (s: BubbleState): string | null =>
  s.finished ? null : s.playerId;
export const selectScores = (s: BubbleState): Record<string, number> => ({ [s.playerId]: s.total });
export const selectResult = (s: BubbleState): GameOutcome | null =>
  s.finished ? { winnerIds: [], scores: { [s.playerId]: s.total } } : null;

/* ---- the floating bubbles: pure, driven by elapsed time passed in by the view ---- */

export interface Bubble {
  id: number;
  /** Centre x as a fraction of the field width. */
  x: number;
  /** Centre y as a fraction of the field width (the field is 4/3 high, so y runs 0..1.33). */
  y: number;
  /** Radius as a fraction of the field width: big, easy to hit. */
  r: number;
  /** Field widths per second. */
  speed: number;
  colour: Colour;
}

export const FIELD_H = 4 / 3;
const mix = (seed: number, id: number) => (seed ^ Math.imul(id + 1, 0x9e3779b1)) >>> 0;

/** Bubble `id`, starting at height `y`. A pure function of (seed, id). */
export function makeBubble(seed: number, id: number, y: number): Bubble {
  const rng = createRng(mix(seed, id));
  const r = 0.1 + rng.next() * 0.04;
  return {
    id,
    x: r + 0.02 + rng.next() * (1 - 2 * r - 0.04),
    y,
    r,
    speed: 0.08 + rng.next() * 0.07,
    colour: COLOURS[rng.int(COLOURS.length)]!,
  };
}

export interface Bubbles {
  bubbles: Bubble[];
  nextId: number;
}

/** Makes sure MIN_TARGETS bubbles have the target colour by recolouring the lowest ones. */
export function ensureTargets(bubbles: Bubble[], target: Colour): Bubble[] {
  const have = bubbles.filter((b) => b.colour === target).length;
  if (have >= MIN_TARGETS) return bubbles;
  let need = MIN_TARGETS - have;
  return bubbles.map((b) => {
    if (need > 0 && b.colour !== target) {
      need -= 1;
      return { ...b, colour: target };
    }
    return b;
  });
}

export function initialBubbles(seed: number, target: Colour): Bubbles {
  const bubbles = Array.from({ length: BUBBLE_COUNT }, (_, i) =>
    makeBubble(seed, i, 0.15 + (i * (FIELD_H + 0.1)) / BUBBLE_COUNT),
  );
  return { bubbles: ensureTargets(bubbles, target), nextId: BUBBLE_COUNT };
}

/** Moves bubbles up; one that leaves the top comes back as a new bubble from below. */
export function stepBubbles(b: Bubbles, dtMs: number, seed: number, target: Colour): Bubbles {
  let nextId = b.nextId;
  const bubbles = b.bubbles.map((bub) => {
    const y = bub.y - (bub.speed * dtMs) / 1000;
    if (y > -bub.r) return { ...bub, y };
    return makeBubble(seed, nextId++, FIELD_H + 0.15);
  });
  return { bubbles: ensureTargets(bubbles, target), nextId };
}

/** Replaces a popped bubble with a new one from below. */
export function popBubble(b: Bubbles, id: number, seed: number, target: Colour): Bubbles {
  let nextId = b.nextId;
  const bubbles = b.bubbles.map((bub) =>
    bub.id === id ? makeBubble(seed, nextId++, FIELD_H + 0.15) : bub,
  );
  return { bubbles: ensureTargets(bubbles, target), nextId };
}
