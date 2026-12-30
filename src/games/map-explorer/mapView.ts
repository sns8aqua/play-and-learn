import { MAP_HEIGHT, MAP_WIDTH } from './data/worldPaths';

/**
 * Pan/zoom of the map window (UI state only, never in the engine). `zoom` 1 shows the whole
 * map; `cx`/`cy` is the window centre in map units; `aspect` is the container width / height.
 */
export interface MapView {
  zoom: number;
  cx: number;
  cy: number;
  aspect: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 8;
export const ZOOM_STEP = 1.6;
/** Share of the window one arrow key press pans. */
export const PAN_STEP = 0.2;
/** A revealed country fills about this share of the window. */
const FIT_SHARE = 0.3;

export const MAP_ASPECT = MAP_WIDTH / MAP_HEIGHT;

/** Window size in map units: at zoom 1 the whole map fits ("contain"). */
export function windowSize(v: Pick<MapView, 'zoom' | 'aspect'>): { w: number; h: number } {
  const w = Math.max(MAP_WIDTH, MAP_HEIGHT * v.aspect) / v.zoom;
  return { w, h: w / v.aspect };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Keeps the zoom in range and the window over the map (centred when it is larger). */
export function clampView(v: MapView): MapView {
  const zoom = clamp(v.zoom, MIN_ZOOM, MAX_ZOOM);
  const { w, h } = windowSize({ zoom, aspect: v.aspect });
  const axis = (c: number, size: number, total: number) =>
    size >= total ? total / 2 : clamp(c, size / 2, total - size / 2);
  return { ...v, zoom, cx: axis(v.cx, w, MAP_WIDTH), cy: axis(v.cy, h, MAP_HEIGHT) };
}

export const initialView = (aspect = MAP_ASPECT): MapView =>
  clampView({ zoom: MIN_ZOOM, cx: MAP_WIDTH / 2, cy: MAP_HEIGHT / 2, aspect });

export function viewBoxOf(v: MapView): string {
  const { w, h } = windowSize(v);
  const r = (n: number) => Math.round(n * 10) / 10;
  return `${r(v.cx - w / 2)} ${r(v.cy - h / 2)} ${r(w)} ${r(h)}`;
}

/** Zooms by `factor`, keeping the map point `focus` (default: window centre) under the pointer. */
export function zoomBy(v: MapView, factor: number, focus?: readonly [number, number]): MapView {
  const zoom = clamp(v.zoom * factor, MIN_ZOOM, MAX_ZOOM);
  const [fx, fy] = focus ?? [v.cx, v.cy];
  const k = v.zoom / zoom;
  return clampView({ ...v, zoom, cx: fx + (v.cx - fx) * k, cy: fy + (v.cy - fy) * k });
}

/** Pans by a share of the window (arrow keys) */
export function panBy(v: MapView, sx: number, sy: number): MapView {
  const { w, h } = windowSize(v);
  return clampView({ ...v, cx: v.cx + sx * w, cy: v.cy + sy * h });
}

/** Pans by map units (dragging). */
export const panUnits = (v: MapView, dx: number, dy: number): MapView =>
  clampView({ ...v, cx: v.cx + dx, cy: v.cy + dy });

/** Centres a country box and zooms so it is clearly visible. */
export function fitBox(v: MapView, box: readonly [number, number, number, number]): MapView {
  const [x0, y0, x1, y1] = box;
  const base = windowSize({ zoom: 1, aspect: v.aspect });
  const zoom = Math.min(
    base.w / Math.max(1, (x1 - x0) / FIT_SHARE),
    base.h / Math.max(1, (y1 - y0) / FIT_SHARE),
  );
  return clampView({ ...v, zoom, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
}
