/** Card art ids. Each maps to a bundled SVG illustration in art.tsx (no emoji, so it looks the same everywhere). */
export const SYMBOLS = [
  'cat',
  'dog',
  'bird',
  'fish',
  'rabbit',
  'turtle',
  'flower',
  'tree',
  'sun',
  'moon',
  'snowflake',
  'anchor',
  'bell',
  'umbrella',
  'rocket',
] as const;
export type SymbolId = (typeof SYMBOLS)[number];

export interface BoardSize {
  id: string;
  label: string;
  cols: number;
  rows: number;
}

/** Offered as the first step of a game. Every size has an even card count and at most SYMBOLS.length pairs. */
export const BOARD_SIZES: readonly BoardSize[] = [
  { id: '4x3', label: 'Small', cols: 4, rows: 3 },
  { id: '4x4', label: 'Medium', cols: 4, rows: 4 },
  { id: '6x4', label: 'Large', cols: 6, rows: 4 },
  { id: '6x5', label: 'Huge', cols: 6, rows: 5 },
];

export const pairsOf = (size: BoardSize): number => (size.cols * size.rows) / 2;
