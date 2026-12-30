/**
 * Pure drawing model for the Pictionary board: pointer positions become strokes in normalised
 * coordinates (0..1 across the canvas), so a resize or rotation redraws the same picture at any
 * size. The drawing is a list of operations: undo removes the last one, so even "Clear" can be
 * undone. Nothing here touches the DOM; the canvas component only converts and paints.
 */
export interface Point {
  x: number;
  y: number;
}

export interface StrokeStyle {
  colour: string;
  /** Line width as a fraction of the canvas width. */
  size: number;
}

export interface Stroke extends StrokeStyle {
  points: Point[];
}

export type DrawOp = { kind: 'stroke'; stroke: Stroke } | { kind: 'clear' };

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Points closer than this (normalised) to the previous one are dropped. */
export const MIN_STEP = 0.003;

export const COLOURS = [
  { id: 'black', label: 'Black', value: '#111827' },
  { id: 'red', label: 'Red', value: '#dc2626' },
  { id: 'blue', label: 'Blue', value: '#2563eb' },
  { id: 'green', label: 'Green', value: '#15803d' },
  { id: 'orange', label: 'Orange', value: '#ea580c' },
  { id: 'purple', label: 'Purple', value: '#7c3aed' },
] as const;

export const SIZES = [
  { id: 'thin', label: 'Thin', value: 0.006 },
  { id: 'medium', label: 'Medium', value: 0.014 },
  { id: 'thick', label: 'Thick', value: 0.03 },
] as const;

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** Pointer position (client coordinates) -> normalised point inside `box`, clamped to the edges. */
export function toPoint(clientX: number, clientY: number, box: Box): Point {
  if (box.width <= 0 || box.height <= 0) return { x: 0, y: 0 };
  return {
    x: clamp01((clientX - box.left) / box.width),
    y: clamp01((clientY - box.top) / box.height),
  };
}

export const toPixels = (p: Point, width: number, height: number): Point => ({
  x: p.x * width,
  y: p.y * height,
});

/** Line width in pixels for a canvas `width` pixels wide (never thinner than 1 px). */
export const lineWidthPx = (stroke: StrokeStyle, width: number): number =>
  Math.max(1, stroke.size * width);

export function beginStroke(ops: readonly DrawOp[], point: Point, style: StrokeStyle): DrawOp[] {
  return [...ops, { kind: 'stroke', stroke: { ...style, points: [point] } }];
}

/** Adds a point to the stroke in progress; returns `ops` unchanged for tiny moves. */
export function extendStroke(ops: readonly DrawOp[], point: Point): readonly DrawOp[] {
  const last = ops[ops.length - 1];
  if (!last || last.kind !== 'stroke') return ops;
  const prev = last.stroke.points[last.stroke.points.length - 1]!;
  if (Math.hypot(point.x - prev.x, point.y - prev.y) < MIN_STEP) return ops;
  const stroke = { ...last.stroke, points: [...last.stroke.points, point] };
  return [...ops.slice(0, -1), { kind: 'stroke', stroke }];
}

export const undo = (ops: readonly DrawOp[]): DrawOp[] => ops.slice(0, -1);

/** Clears the board (undoable). Clearing an empty board does nothing. */
export const clear = (ops: readonly DrawOp[]): readonly DrawOp[] =>
  visibleStrokes(ops).length === 0 ? ops : [...ops, { kind: 'clear' }];

/** Strokes drawn since the last clear, oldest first. */
export function visibleStrokes(ops: readonly DrawOp[]): Stroke[] {
  const out: Stroke[] = [];
  for (const op of ops) {
    if (op.kind === 'clear') out.length = 0;
    else out.push(op.stroke);
  }
  return out;
}
