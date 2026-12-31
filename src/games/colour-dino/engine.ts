import type { GameOutcome, GameSettings, Player, Rng } from '@/core/types';

/**
 * Rules: pick a colour, then tap a part of the picture to paint it. There is no right or wrong
 * colour. The picture is finished when every part is painted (or when the child taps Done after
 * painting at least one part). Solo only.
 */
export const PALETTE = [
  { id: 'red', hex: '#ef4444', name: 'Red' },
  { id: 'orange', hex: '#f97316', name: 'Orange' },
  { id: 'yellow', hex: '#facc15', name: 'Yellow' },
  { id: 'green', hex: '#22c55e', name: 'Green' },
  { id: 'blue', hex: '#3b82f6', name: 'Blue' },
  { id: 'purple', hex: '#a855f7', name: 'Purple' },
  { id: 'pink', hex: '#ec4899', name: 'Pink' },
  { id: 'brown', hex: '#a16207', name: 'Brown' },
] as const;
export type ColourId = (typeof PALETTE)[number]['id'];

/** The parts of the picture, back to front. */
export const REGIONS = [
  { id: 'sky', name: 'Sky' },
  { id: 'sun', name: 'Sun' },
  { id: 'ground', name: 'Ground' },
  { id: 'tree', name: 'Tree' },
  { id: 'spikes', name: 'Dino spikes' },
  { id: 'body', name: 'Dino body' },
  { id: 'belly', name: 'Dino belly' },
  { id: 'egg', name: 'Egg' },
] as const;
export type RegionId = (typeof REGIONS)[number]['id'];

export interface ColourState {
  playerId: string;
  selected: ColourId;
  painted: Partial<Record<RegionId, ColourId>>;
  last: { kind: 'paint'; n: number } | null;
  finished: boolean;
}

export type ColourAction =
  { type: 'pick'; colour: ColourId } | { type: 'paint'; region: RegionId } | { type: 'done' };

const isColour = (c: string): c is ColourId => PALETTE.some((p) => p.id === c);
const isRegion = (r: string): r is RegionId => REGIONS.some((x) => x.id === r);

export function createInitialState(ctx: {
  players: Player[];
  settings: GameSettings;
  rng: Rng;
}): ColourState {
  if (ctx.players.length !== 1) throw new RangeError('Colour the Dino is a one-player game');
  return {
    playerId: ctx.players[0]!.id,
    selected: 'red',
    painted: {},
    last: null,
    finished: false,
  };
}

export const paintedCount = (s: ColourState): number => Object.keys(s.painted).length;

export function reducer(state: ColourState, action: ColourAction): ColourState {
  if (state.finished) return state;
  switch (action.type) {
    case 'pick':
      return isColour(action.colour) ? { ...state, selected: action.colour } : state;
    case 'paint': {
      if (!isRegion(action.region)) return state;
      const painted = { ...state.painted, [action.region]: state.selected };
      const n = (state.last?.n ?? 0) + 1;
      return {
        ...state,
        painted,
        last: { kind: 'paint', n },
        finished: Object.keys(painted).length === REGIONS.length,
      };
    }
    case 'done':
      return paintedCount(state) > 0 ? { ...state, finished: true } : state;
  }
}

export const selectCurrentPlayerId = (s: ColourState): string | null =>
  s.finished ? null : s.playerId;
export const selectScores = (s: ColourState): Record<string, number> => ({
  [s.playerId]: paintedCount(s),
});
export const selectResult = (s: ColourState): GameOutcome | null =>
  s.finished ? { winnerIds: [], scores: { [s.playerId]: paintedCount(s) } } : null;
