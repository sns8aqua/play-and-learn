export interface GridSize {
  /** Also the leaderboard variant, so bests for 3x3 and 4x4 never mix. */
  id: string;
  label: string;
  /** Tiles per side. */
  n: number;
  /** Random legal moves played backwards from the solved board to make the start. */
  scramble: number;
  /** Points for solving it (the scoreboard; the natural metric is the move count). */
  points: number;
}

/** Offered as the first step of a game, like Memory Match's board size. */
export const GRID_SIZES: readonly GridSize[] = [
  { id: '3x3', label: 'Small', n: 3, scramble: 40, points: 10 },
  { id: '4x4', label: 'Big', n: 4, scramble: 80, points: 20 },
];
