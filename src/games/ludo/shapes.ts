/** Each player's tokens have their own shape as well as their colour (never colour alone). */
export const SHAPES = ['circle', 'square', 'triangle', 'diamond'] as const;
export type Shape = (typeof SHAPES)[number];

/** The shape of a player's tokens, by their place in the turn order. */
export const shapeOf = (order: readonly string[], id: string): Shape =>
  SHAPES[Math.max(0, order.indexOf(id)) % SHAPES.length]!;
