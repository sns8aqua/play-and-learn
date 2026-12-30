import type { MapCountry } from './data/countries';

/** Screen radius (px) of the hit circle on tiny countries: a 48 px target once zoomed in. */
export const HIT_PX = 24;
/** Upper bound in map units so circles do not swallow whole regions when zoomed out. */
export const MAX_HIT_UNITS = 90;
/** Hit circles are always at least this much larger than the drawn shape. */
const HIT_MARGIN = 1.25;

const drawnRadius = (c: MapCountry) => {
  const [x0, y0, x1, y1] = c.shape.box;
  return Math.hypot(x1 - x0, y1 - y0) / 2;
};

/** Tiny countries get a ring until, zoomed in, their own shape is a comfortable target. */
export const needsHitRing = (c: MapCountry, unitsPerPx: number) =>
  c.shape.tiny && drawnRadius(c) / unitsPerPx < HIT_PX;

export function hitRadius(c: MapCountry, unitsPerPx: number): number {
  const drawn = drawnRadius(c);
  return Math.max(Math.min(HIT_PX * unitsPerPx, MAX_HIT_UNITS), drawn * HIT_MARGIN, 1);
}
