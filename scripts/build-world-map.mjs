// Builds the Map Explorer world map from Natural Earth Admin 0 countries (public domain).
//
//   node scripts/build-world-map.mjs <path/to/ne_50m_admin_0_countries.geojson> [version]
//
// Source (downloaded by hand, once, into an empty folder outside the repo; never committed):
//   https://github.com/nvkelso/natural-earth-vector  geojson/ne_50m_admin_0_countries.geojson
// The input is untrusted data: it is only parsed as JSON and every field used is checked.
// No dependencies. Steps: drop Antarctica, Robinson projection, Douglas-Peucker simplification,
// drop tiny rings, round to integers, emit relative SVG path strings as a typed TS module.
// Disputed / unassigned areas are drawn as neutral, unnamed, non-interactive shapes.
import { readFileSync, writeFileSync } from 'node:fs';

const [input, version = 'unknown'] = process.argv.slice(2);
if (!input) {
  console.error('usage: node scripts/build-world-map.mjs <geojson> [version]');
  process.exit(1);
}
const OUT = 'src/games/map-explorer/data/worldPaths.ts';

/** Map width in viewBox units (integer coordinates, so 10000 keeps sub-pixel precision). */
const WIDTH = 10000;
/** Douglas-Peucker tolerance in viewBox units. */
const TOLERANCE = 2.5;
/** Retry tolerance for microstates that collapse at TOLERANCE. */
const FINE_TOLERANCE = 0.5;
/** Rings smaller than this (square units) are dropped, except a country's largest ring. */
const MIN_RING_AREA = 40;
/** A country whose drawn box is smaller than this (both sides) gets an enlarged hit circle. */
const TINY_SIZE = 90;
const SOUTH_LIMIT = -57;
/** Shown as neutral, unnamed land: disputed or not an ISO country (see Phase 10 handoff). */
const NEUTRAL_CODES = new Set(['TW', 'XK', 'PS', 'EH', 'FK', 'IO']);
const DROP_CODES = new Set(['AQ']);
const CONTINENTS = new Set([
  'Europe',
  'Asia',
  'Africa',
  'North America',
  'South America',
  'Oceania',
]);

// Robinson projection table (every 5 degrees of latitude).
const PLEN = [
  1, 0.9986, 0.9954, 0.99, 0.9822, 0.973, 0.96, 0.9427, 0.9216, 0.8962, 0.8679, 0.835, 0.7986,
  0.7597, 0.7186, 0.6732, 0.6213, 0.5722, 0.5322,
];
const PDFE = [
  0, 0.062, 0.124, 0.186, 0.248, 0.31, 0.372, 0.434, 0.4958, 0.5571, 0.6176, 0.6769, 0.7346, 0.7903,
  0.8435, 0.8936, 0.9394, 0.9761, 1,
];
const R = WIDTH / (2 * 0.8487 * Math.PI);
function robinson(lon, lat) {
  const a = Math.min(Math.abs(lat), 90) / 5;
  const i = Math.min(Math.floor(a), 17);
  const f = a - i;
  const plen = PLEN[i] + (PLEN[i + 1] - PLEN[i]) * f;
  const pdfe = PDFE[i] + (PDFE[i + 1] - PDFE[i]) * f;
  const x = 0.8487 * R * plen * ((lon * Math.PI) / 180) + WIDTH / 2;
  const y = -1.3523 * R * pdfe * Math.sign(lat);
  return [x, y];
}

const fail = (msg) => {
  console.error(`build-world-map: ${msg}`);
  process.exit(1);
};
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const NAME_RE = /^[\p{L}\p{M} .,'()&-]{2,60}$/u;

function readFeatures() {
  let json;
  try {
    json = JSON.parse(readFileSync(input, 'utf8'));
  } catch {
    fail('input is not valid JSON');
  }
  if (json?.type !== 'FeatureCollection' || !Array.isArray(json.features)) {
    fail('expected a GeoJSON FeatureCollection');
  }
  return json.features;
}

/** ISO alpha-2 for a feature, or null for areas without one (drawn neutral). */
function codeOf(p) {
  const ok = (c) => typeof c === 'string' && /^[A-Z]{2}$/.test(c);
  if (ok(p.ISO_A2)) return p.ISO_A2;
  // Natural Earth leaves ISO_A2 at -99 for France and Norway (overseas parts); EH has the code.
  if (['Sovereign country', 'Country'].includes(p.TYPE) && ok(p.ISO_A2_EH)) return p.ISO_A2_EH;
  return null;
}

/** Natural Earth continent, or for open-ocean islands the UN region (Americas split N/S). */
function continentOf(p) {
  if (CONTINENTS.has(p.CONTINENT)) return p.CONTINENT;
  if (p.REGION_UN === 'Americas') {
    return p.SUBREGION === 'South America' ? 'South America' : 'North America';
  }
  if (CONTINENTS.has(p.REGION_UN)) return p.REGION_UN;
  return null;
}

function polygonsOf(geometry) {
  if (geometry?.type === 'Polygon') return [geometry.coordinates];
  if (geometry?.type === 'MultiPolygon') return geometry.coordinates;
  fail(`unsupported geometry ${String(geometry?.type)}`);
}

function checkRing(ring) {
  if (!Array.isArray(ring) || ring.length < 4) fail('ring with fewer than 4 points');
  for (const pt of ring) {
    if (!Array.isArray(pt) || !isNum(pt[0]) || !isNum(pt[1])) fail('non-numeric coordinate');
    if (Math.abs(pt[0]) > 180 || Math.abs(pt[1]) > 90) fail('coordinate out of range');
  }
}

function simplify(points, tol) {
  if (points.length <= 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    const [ax, ay] = points[s];
    const [bx, by] = points[e];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let max = 0;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const [px, py] = points[i];
      const d =
        len === 1 && dx === 0 && dy === 0
          ? Math.hypot(px - ax, py - ay)
          : Math.abs(dy * px - dx * py + bx * ay - by * ax) / len;
      if (d > max) {
        max = d;
        idx = i;
      }
    }
    if (max > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const area = (pts) =>
  Math.abs(
    pts.reduce((sum, [x, y], i) => {
      const [nx, ny] = pts[(i + 1) % pts.length];
      return sum + x * ny - nx * y;
    }, 0) / 2,
  );

/**
 * Projected, simplified, rounded rings of one feature (largest ring always kept). Microstates
 * that vanish at the normal tolerance are retried with a finer one, so every country is drawn.
 */
function ringsOf(geometry) {
  const rings = ringsAt(geometry, TOLERANCE);
  return rings.length > 0 ? rings : ringsAt(geometry, FINE_TOLERANCE);
}

function ringsAt(geometry, tolerance) {
  const rings = [];
  for (const polygon of polygonsOf(geometry)) {
    for (const ring of polygon) {
      checkRing(ring);
      const clipped = ring.map(([lon, lat]) => robinson(lon, Math.max(lat, SOUTH_LIMIT)));
      // Closed ring: simplify the open polyline (first == last point).
      const simple = simplify(clipped, tolerance).map(([x, y]) => [Math.round(x), Math.round(y)]);
      const dedup = simple.filter(
        (p, i) => i === 0 || p[0] !== simple[i - 1][0] || p[1] !== simple[i - 1][1],
      );
      if (dedup.length >= 4) rings.push(dedup);
    }
  }
  if (rings.length === 0) return [];
  const areas = rings.map(area);
  const largest = areas.indexOf(Math.max(...areas));
  return rings.filter((_, i) => i === largest || areas[i] >= MIN_RING_AREA);
}

/** Compact relative path: M x y l dx dy ... z per ring (closing point dropped). */
function pathOf(rings, offsetY) {
  const num = (n, first) => (first || n < 0 ? `${n}` : ` ${n}`);
  return rings
    .map((ring) => {
      const pts = ring.slice(0, -1);
      let [px, py] = pts[0];
      let d = `M${px} ${py - offsetY}l`;
      pts.slice(1).forEach(([x, y], i) => {
        d += num(x - px, i === 0) + num(y - py, false);
        px = x;
        py = y;
      });
      return `${d}z`;
    })
    .join('');
}

/** Share of the largest ring's area a ring needs to count towards the country's box. */
const MAIN_SHARE = 0.1;

/**
 * Bounds of the country's main parts: far-flung small islands (Chatham Islands across the
 * date line, the Aleutians) would otherwise stretch the box over the whole map.
 */
function boxOf(rings) {
  const areas = rings.map(area);
  const big = Math.max(...areas);
  const main = rings.filter((_, i) => areas[i] >= big * MAIN_SHARE);
  const xs = main.flat().map((p) => p[0]);
  const ys = main.flat().map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

const shapes = [];
const neutral = [];
for (const f of readFeatures()) {
  const p = f?.properties;
  if (!p || typeof p !== 'object') fail('feature without properties');
  const code = codeOf(p);
  if (code && DROP_CODES.has(code)) continue;
  const rings = ringsOf(f.geometry);
  if (rings.length === 0) continue;
  if (!code || NEUTRAL_CODES.has(code)) {
    neutral.push({ rings });
    continue;
  }
  const name = typeof p.NAME === 'string' ? p.NAME.trim() : '';
  if (!NAME_RE.test(name)) fail(`unexpected name for ${code}`);
  const continent = continentOf(p);
  if (!continent) fail(`unexpected continent for ${code}`);
  if (!isNum(p.LABEL_X) || !isNum(p.LABEL_Y)) fail(`no label point for ${code}`);
  if (shapes.some((s) => s.code === code)) fail(`duplicate code ${code}`);
  shapes.push({ code, name, continent, rings, label: robinson(p.LABEL_X, p.LABEL_Y) });
}

const all = [...shapes, ...neutral].flatMap((s) => s.rings.flat());
const minY = Math.min(...all.map((p) => p[1]));
const maxY = Math.max(...all.map((p) => p[1]));
const height = maxY - minY;
shapes.sort((a, b) => a.code.localeCompare(b.code));

const lines = shapes.map((s) => {
  const [x0, y0, x1, y1] = boxOf(s.rings);
  const tiny = x1 - x0 < TINY_SIZE && y1 - y0 < TINY_SIZE;
  const entry = {
    id: s.code.toLowerCase(),
    name: s.name,
    continent: s.continent,
    box: [x0, y0 - minY, x1, y1 - minY],
    label: [Math.round(s.label[0]), Math.round(s.label[1] - minY)],
    tiny,
    d: pathOf(s.rings, minY),
  };
  return `  ${JSON.stringify(entry)},`;
});
const neutralLines = neutral.map((s) => `  ${JSON.stringify(pathOf(s.rings, minY))},`);

const out = `// Generated by scripts/build-world-map.mjs from Natural Earth ${version}
// (1:50m Admin 0 countries, public domain). Do not edit by hand; re-run the script.
// Robinson projection, Douglas-Peucker tolerance ${TOLERANCE}/${WIDTH}, Antarctica removed.
import type { Continent } from '@/games/content/schema';

export interface MapShape {
  /** ISO 3166-1 alpha-2, lowercase. */
  id: string;
  /** Natural Earth short name (the game prefers the country list name when it has one). */
  name: string;
  continent: Continent;
  /** Drawn bounds [x0, y0, x1, y1] in viewBox units. */
  box: readonly [number, number, number, number];
  /** Label / hit point in viewBox units. */
  label: readonly [number, number];
  /** Too small to tap: the view adds an enlarged hit circle. */
  tiny: boolean;
  /** SVG path data. */
  d: string;
}

export const MAP_WIDTH = ${WIDTH};
export const MAP_HEIGHT = ${height};

export const MAP_SHAPES: readonly MapShape[] = [
${lines.join('\n')}
];

/** Disputed or unassigned areas: drawn neutral, unnamed, never a question or an answer. */
export const MAP_NEUTRAL: readonly string[] = [
${neutralLines.join('\n')}
];
`;
writeFileSync(OUT, out);
console.warn(
  `wrote ${OUT}: ${shapes.length} countries, ${neutral.length} neutral areas, ` +
    `${
      shapes.filter((s) => {
        const [x0, y0, x1, y1] = boxOf(s.rings);
        return x1 - x0 < TINY_SIZE && y1 - y0 < TINY_SIZE;
      }).length
    } tiny, ${out.length} bytes`,
);
