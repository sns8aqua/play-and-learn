import type { Question } from '@/core/questions/types';
import type { Difficulty } from '@/core/types';
import { COUNTRIES } from '@/games/content/flag';
import type { Continent } from '@/games/content/schema';
import { MAP_SHAPES, type MapShape } from './worldPaths';

/** A tappable country on the map. Names come from the country list when it has the country. */
export interface MapCountry {
  id: string;
  name: string;
  continent: Continent;
  /** In the Flag Challenge country list, so it can be asked about. */
  inList: boolean;
  shape: MapShape;
}

/** A country whose drawn box is at least this wide or tall (viewBox units) counts as large. */
export const LARGE_SIZE = 200;

const listed = new Map(COUNTRIES.map((c) => [c.code, c]));

export const MAP_COUNTRIES: readonly MapCountry[] = MAP_SHAPES.map((shape) => {
  const c = listed.get(shape.id);
  return {
    id: shape.id,
    name: c?.name ?? shape.name,
    continent: c?.continent ?? shape.continent,
    inList: !!c,
    shape,
  };
}).sort((a, b) => a.name.localeCompare(b.name));

export const MAP_BY_ID: Readonly<Record<string, MapCountry>> = Object.fromEntries(
  MAP_COUNTRIES.map((c) => [c.id, c]),
);

export const isLarge = (s: MapShape) =>
  Math.max(s.box[2] - s.box[0], s.box[3] - s.box[1]) >= LARGE_SIZE;

/**
 * Question pools by difficulty (codes from the country list only; disputed areas are never in
 * the map's tappable set, so never asked):
 * - easy: large, well-known countries (Flag Challenge easy tier, large on the map);
 * - medium: more countries (easy + medium tiers), anything but the tiniest;
 * - hard: small countries and islands (tiny on the map) plus the hard tier.
 */
function tiersOf(c: MapCountry, tier: Difficulty): Difficulty[] {
  const out: Difficulty[] = [];
  if (tier === 'easy' && isLarge(c.shape)) out.push('easy');
  if (tier !== 'hard' && !c.shape.tiny) out.push('medium');
  if (tier === 'hard' || c.shape.tiny) out.push('hard');
  return out;
}

const toQuestion = (c: MapCountry, difficulty: Difficulty): Question => ({
  id: c.id,
  category: 'map',
  type: 'picture',
  difficulty,
  prompt: `Find ${c.name} on the map`,
  image: c.id,
  options: [{ id: c.id, label: c.name }],
  correct: c.id,
  explanation: `${c.name} is in ${c.continent}.`,
  hints: [`It is in ${c.continent}.`],
});

/**
 * One Question per country and tier it belongs to. Ids are the country codes, so the shared
 * picker never repeats a country within a session even when tiers overlap.
 */
export const MAP_QUESTIONS: readonly Question[] = COUNTRIES.flatMap((country) => {
  const c = MAP_BY_ID[country.code];
  return c ? tiersOf(c, country.tier).map((d) => toQuestion(c, d)) : [];
});

/** Every code a player may answer with (any drawn, non-disputed country). */
export const ANSWER_CODES: readonly string[] = MAP_COUNTRIES.map((c) => c.id);
