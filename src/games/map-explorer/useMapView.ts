import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  clampView,
  fitBox,
  initialView,
  PAN_STEP,
  panBy,
  panUnits,
  windowSize,
  ZOOM_STEP,
  zoomBy,
  type MapView,
} from './mapView';

/** Movement (px) after which a press counts as a drag, not a tap. */
const DRAG_PX = 8;
/** Assumed width before the container is measured (jsdom, first paint). */
const FALLBACK_PX = 1000;

type Point = { x: number; y: number };

/**
 * Pan and zoom for the map: buttons, keyboard (arrows, + and -, 0 resets), one-finger or mouse
 * drag and two-finger pinch. A drag suppresses the click that follows it (`wasDrag`).
 */
export function useMapView() {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<MapView>(() => initialView());
  const [pxWidth, setPxWidth] = useState(0);
  const pointers = useRef(new Map<number, Point>());
  const origin = useRef<Point | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      if (width <= 0 || height <= 0) return;
      setPxWidth(width);
      setView((v) => clampView({ ...v, aspect: width / height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /** Stable, so effects can depend on it. */
  const showBox = useCallback(
    (box: readonly [number, number, number, number]) => setView((v) => fitBox(v, box)),
    [],
  );

  const unitsPerPx = windowSize(view).w / (pxWidth || FALLBACK_PX);

  /** Map coordinates of a client point. */
  function toMap(p: Point): [number, number] {
    const rect = ref.current!.getBoundingClientRect();
    const { w, h } = windowSize(view);
    const upp = w / (rect.width || FALLBACK_PX);
    return [view.cx - w / 2 + (p.x - rect.left) * upp, view.cy - h / 2 + (p.y - rect.top) * upp];
  }

  function onPointerDown(e: PointerEvent) {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      origin.current = { x: e.clientX, y: e.clientY };
      dragged.current = false;
    }
  }

  function onPointerMove(e: PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    const all = [...pointers.current.entries()];
    if (all.length === 1 && origin.current) {
      const moved = Math.hypot(next.x - origin.current.x, next.y - origin.current.y);
      if (moved > DRAG_PX) dragged.current = true;
      if (dragged.current) {
        setView((v) => panUnits(v, (prev.x - next.x) * unitsPerPx, (prev.y - next.y) * unitsPerPx));
      }
    } else if (all.length === 2) {
      const other = all.find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      if (before > 0 && after > 0) {
        const focus = toMap({ x: (next.x + other.x) / 2, y: (next.y + other.y) / 2 });
        setView((v) => zoomBy(v, after / before, focus));
      }
      dragged.current = true;
    }
    pointers.current.set(e.pointerId, next);
  }

  function onPointerEnd(e: PointerEvent) {
    pointers.current.delete(e.pointerId);
  }

  function onKeyDown(e: KeyboardEvent) {
    const actions: Record<string, (v: MapView) => MapView> = {
      ArrowLeft: (v) => panBy(v, -PAN_STEP, 0),
      ArrowRight: (v) => panBy(v, PAN_STEP, 0),
      ArrowUp: (v) => panBy(v, 0, -PAN_STEP),
      ArrowDown: (v) => panBy(v, 0, PAN_STEP),
      '+': (v) => zoomBy(v, ZOOM_STEP),
      '=': (v) => zoomBy(v, ZOOM_STEP),
      '-': (v) => zoomBy(v, 1 / ZOOM_STEP),
      _: (v) => zoomBy(v, 1 / ZOOM_STEP),
      '0': (v) => initialView(v.aspect),
    };
    const act = actions[e.key];
    if (!act) return;
    e.preventDefault();
    setView(act);
  }

  return {
    ref,
    view,
    unitsPerPx,
    zoomIn: () => setView((v) => zoomBy(v, ZOOM_STEP)),
    zoomOut: () => setView((v) => zoomBy(v, 1 / ZOOM_STEP)),
    reset: () => setView((v) => initialView(v.aspect)),
    showBox,
    /** True (once) when the press that produced this click was a drag or pinch. */
    wasDrag: () => {
      const d = dragged.current;
      dragged.current = false;
      return d;
    },
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onPointerLeave: onPointerEnd,
      onKeyDown,
    },
  };
}
