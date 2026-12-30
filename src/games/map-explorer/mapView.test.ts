import { describe, expect, it } from 'vitest';
import { MAP_BY_ID, MAP_COUNTRIES } from './data/countries';
import { MAP_HEIGHT, MAP_WIDTH } from './data/worldPaths';
import { HIT_PX, hitRadius, needsHitRing } from './hitArea';
import {
  clampView,
  fitBox,
  initialView,
  MAX_ZOOM,
  panBy,
  viewBoxOf,
  windowSize,
  zoomBy,
} from './mapView';
import { searchCountries } from './search';

describe('map view (pan and zoom)', () => {
  it('starts with the whole map visible', () => {
    const v = initialView();
    expect(viewBoxOf(v)).toBe(`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`);
  });

  it('a taller container shows the whole width with sea above and below', () => {
    const v = initialView(1.5);
    const { w, h } = windowSize(v);
    expect(w).toBe(MAP_WIDTH);
    expect(h).toBeGreaterThan(MAP_HEIGHT);
    expect(v.cy).toBe(MAP_HEIGHT / 2);
  });

  it('keeps zoom within 1..8 and the window over the map', () => {
    let v = initialView();
    for (let i = 0; i < 20; i++) v = zoomBy(v, 2);
    expect(v.zoom).toBe(MAX_ZOOM);
    for (let i = 0; i < 50; i++) v = panBy(v, -1, -1);
    const { w, h } = windowSize(v);
    expect(v.cx).toBeCloseTo(w / 2);
    expect(v.cy).toBeCloseTo(h / 2);
    expect(zoomBy(v, 0.0001).zoom).toBe(1);
    expect(clampView({ ...v, zoom: 0.1 }).zoom).toBe(1);
  });

  it('zooming keeps the focus point in place', () => {
    const v = zoomBy(initialView(), 2);
    const focus: [number, number] = [6000, 1500];
    const z = zoomBy(v, 1.5, focus);
    // Same relative position of the focus point inside the window before and after.
    const rel = (view: typeof v) => {
      const { w } = windowSize(view);
      return (focus[0] - (view.cx - w / 2)) / w;
    };
    expect(rel(z)).toBeCloseTo(rel(v));
  });

  it('fits a small country by zooming in and centring it', () => {
    const lu = MAP_BY_ID.lu!;
    const v = fitBox(initialView(), lu.shape.box);
    expect(v.zoom).toBe(MAX_ZOOM);
    const [x0, , x1] = lu.shape.box;
    expect(v.cx).toBeCloseTo((x0 + x1) / 2);
    expect(fitBox(initialView(), MAP_BY_ID.ru!.shape.box).zoom).toBe(1);
  });
});

describe('hit areas on tiny countries', () => {
  const tiny = MAP_COUNTRIES.filter((c) => c.shape.tiny);

  it('are always larger than the drawn shape', () => {
    for (const upp of [0.5, 2, 10, 30]) {
      for (const c of tiny) {
        const [x0, y0, x1, y1] = c.shape.box;
        expect(hitRadius(c, upp)).toBeGreaterThan(Math.hypot(x1 - x0, y1 - y0) / 2);
      }
    }
  });

  it('reach a 48 px target when zoomed in on a phone', () => {
    // 375 px wide map at zoom 8: the window is MAP_WIDTH / 8 units wide.
    const upp = MAP_WIDTH / MAX_ZOOM / 359;
    for (const c of tiny.filter((t) => needsHitRing(t, upp))) {
      expect((hitRadius(c, upp) / upp) * 2).toBeGreaterThanOrEqual(HIT_PX * 2);
    }
  });

  it('are dropped once the shape itself is big enough on screen', () => {
    expect(needsHitRing(MAP_BY_ID.lu!, 30)).toBe(true);
    expect(needsHitRing(MAP_BY_ID.lu!, 0.05)).toBe(false);
    expect(needsHitRing(MAP_BY_ID.br!, 30)).toBe(false);
  });
});

describe('country search', () => {
  it('lists names starting with the query first, ignoring case and accents', () => {
    const names = searchCountries('IND').map((c) => c.name);
    expect(names[0]).toBe('India');
    expect(names).toContain('Indonesia');
    expect(searchCountries('sao tome')[0]?.id).toBe('st');
    expect(searchCountries('  ')).toEqual([]);
    expect(searchCountries('zzzz')).toEqual([]);
  });

  it('finds every country on the map by its full name', () => {
    for (const c of MAP_COUNTRIES) expect(searchCountries(c.name)).toContain(c);
  });
});
