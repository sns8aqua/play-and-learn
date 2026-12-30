import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type PointerEvent,
  type RefObject,
  type SetStateAction,
} from 'react';
import {
  beginStroke,
  extendStroke,
  lineWidthPx,
  toPixels,
  toPoint,
  visibleStrokes,
  type DrawOp,
  type StrokeStyle,
} from './strokes';

interface Props {
  ops: readonly DrawOp[];
  onChange: Dispatch<SetStateAction<readonly DrawOp[]>>;
  style: StrokeStyle;
}

function paint(canvas: HTMLCanvasElement, ops: readonly DrawOp[]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stroke of visibleStrokes(ops)) {
    const pts = stroke.points.map((p) => toPixels(p, width, height));
    const w = lineWidthPx(stroke, width);
    ctx.strokeStyle = stroke.colour;
    ctx.fillStyle = stroke.colour;
    ctx.lineWidth = w;
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0]!.x, pts[0]!.y, w / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0]!.x, pts[0]!.y);
    for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

/** Keeps the canvas bitmap at its on-screen size (times the pixel ratio); returns that size. */
function useCanvasSize(ref: RefObject<HTMLCanvasElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const measure = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      setSize({ width: Math.round(rect.width * ratio), height: Math.round(rect.height * ratio) });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/**
 * The drawing board: the only canvas in the app (ARCHITECTURE 2). Pointer events cover touch,
 * pen and mouse; one finger draws at a time. The picture lives in memory only (props from the
 * turn); nothing is saved or exported.
 */
export function DrawingCanvas({ ops, onChange, style }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const activePointer = useRef<number | null>(null);
  const size = useCanvasSize(ref);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || size.width === 0) return;
    canvas.width = size.width;
    canvas.height = size.height;
    paint(canvas, ops);
  }, [ops, size]);

  const pointAt = (e: PointerEvent<HTMLCanvasElement>) =>
    toPoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label="Drawing board. Draw with a finger, pen or mouse."
      data-strokes={visibleStrokes(ops).length}
      className="block aspect-[4/3] max-h-[55dvh] w-full touch-none rounded-2xl bg-white shadow-card ring-2 ring-slate-300"
      onPointerDown={(e) => {
        if (activePointer.current !== null) return;
        e.preventDefault();
        activePointer.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const point = pointAt(e);
        onChange((prev) => beginStroke(prev, point, style));
      }}
      onPointerMove={(e) => {
        if (activePointer.current !== e.pointerId) return;
        const point = pointAt(e);
        onChange((prev) => extendStroke(prev, point));
      }}
      onPointerUp={(e) => {
        if (activePointer.current === e.pointerId) activePointer.current = null;
      }}
      onPointerCancel={(e) => {
        if (activePointer.current === e.pointerId) activePointer.current = null;
      }}
    />
  );
}
