import type { AgeGroup } from '@/core/types';

/** Tile ids in board order. Each has a symbol and a colour in art.tsx (never colour alone). */
export const TILES = ['star', 'heart', 'moon', 'leaf', 'sun', 'drop'] as const;
export type TileId = (typeof TILES)[number];

export interface RecallConfig {
  /** How many tiles are on the board (the first N of TILES). */
  tiles: number;
  /** Length of the first sequence. */
  start: number;
}

/**
 * Difficulty per player, from their age group: 4 tiles and a 1-tile start for ages 4-9, 6 tiles
 * and a 2-tile start from 10-12 up. Playback speed is a UI concern (schedule.ts).
 */
export const CONFIG_BY_AGE: Record<AgeGroup, RecallConfig> = {
  '4-6': { tiles: 4, start: 1 },
  '7-9': { tiles: 4, start: 1 },
  '10-12': { tiles: 6, start: 2 },
  '13+': { tiles: 6, start: 2 },
  adult: { tiles: 6, start: 2 },
};

/** A turn ends once a sequence this long has been repeated, so a game always finishes. */
export const MAX_SEQUENCE = 30;
