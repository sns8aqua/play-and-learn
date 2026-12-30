import { describe, expect, it } from 'vitest';
import {
  MIN_STEP,
  beginStroke,
  clear,
  extendStroke,
  lineWidthPx,
  toPixels,
  toPoint,
  undo,
  visibleStrokes,
  type DrawOp,
} from './strokes';

const box = { left: 10, top: 20, width: 200, height: 100 };
const style = { colour: '#111827', size: 0.01 };
const line = (ops: readonly DrawOp[], ...pts: [number, number][]) => {
  let out = beginStroke(ops, { x: pts[0]![0], y: pts[0]![1] }, style) as readonly DrawOp[];
  for (const [x, y] of pts.slice(1)) out = extendStroke(out, { x, y });
  return out;
};

describe('pointer to stroke conversion', () => {
  it('normalises client coordinates to the board and clamps at the edges', () => {
    expect(toPoint(110, 70, box)).toEqual({ x: 0.5, y: 0.5 });
    expect(toPoint(10, 20, box)).toEqual({ x: 0, y: 0 });
    expect(toPoint(-50, 500, box)).toEqual({ x: 0, y: 1 });
    expect(toPoint(Number.NaN, 70, box)).toEqual({ x: 0, y: 0.5 });
    expect(toPoint(50, 50, { ...box, width: 0 })).toEqual({ x: 0, y: 0 });
  });

  it('maps back to pixels at any canvas size (resize keeps the picture)', () => {
    const p = toPoint(60, 45, box);
    expect(toPixels(p, 200, 100)).toEqual({ x: 50, y: 25 });
    expect(toPixels(p, 800, 600)).toEqual({ x: 200, y: 150 });
    expect(lineWidthPx(style, 400)).toBe(4);
    expect(lineWidthPx(style, 20)).toBe(1);
  });

  it('builds strokes from a pointer path and drops tiny moves', () => {
    const ops = line([], [0.1, 0.1], [0.1 + MIN_STEP / 2, 0.1], [0.3, 0.3], [0.5, 0.3]);
    const [stroke] = visibleStrokes(ops);
    expect(stroke!.points).toEqual([
      { x: 0.1, y: 0.1 },
      { x: 0.3, y: 0.3 },
      { x: 0.5, y: 0.3 },
    ]);
    expect(stroke!.colour).toBe('#111827');
    expect(extendStroke([], { x: 1, y: 1 })).toEqual([]);
  });

  it('undo removes the last stroke; clear is undoable; clearing nothing is a no-op', () => {
    let ops = line(line([], [0, 0], [0.5, 0.5]), [0.2, 0.8], [0.8, 0.2]);
    expect(visibleStrokes(ops)).toHaveLength(2);
    ops = clear(ops);
    expect(visibleStrokes(ops)).toEqual([]);
    expect(clear(ops)).toBe(ops);
    ops = undo(ops);
    expect(visibleStrokes(ops)).toHaveLength(2);
    ops = undo(ops);
    expect(visibleStrokes(ops)).toHaveLength(1);
    expect(undo(undo(ops))).toEqual([]);
  });

  it('strokes after a clear start a fresh picture', () => {
    const ops = line(clear(line([], [0, 0], [1, 1])), [0.4, 0.4], [0.6, 0.6]);
    expect(visibleStrokes(ops).map((s) => s.points[0])).toEqual([{ x: 0.4, y: 0.4 }]);
  });
});
