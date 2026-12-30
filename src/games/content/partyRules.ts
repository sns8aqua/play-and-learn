import type { Question } from '@/core/questions/types';
import {
  PARTY_CATEGORIES,
  PARTY_EASY_CATEGORIES,
  PARTY_GAME_CATEGORIES,
  PARTY_MIN_PER_GAME_DIFFICULTY,
} from './banks';

/**
 * Word rules for the party-words bank (Phase 14), run by the content validator on top of the
 * shared question checks. Party words are read aloud and acted in front of children, so the
 * banned list errs on the side of caution. Matching is whole-word and case-insensitive.
 */
export const BANNED_WORDS: readonly string[] = [
  // violence and weapons
  'kill', 'killer', 'killing', 'murder', 'dead', 'death', 'die', 'dying', 'blood', 'bloody',
  'gun', 'guns', 'shoot', 'shooting', 'knife', 'stab', 'bomb', 'weapon', 'war', 'poison', 'grave',
  // alcohol, smoking and drugs
  'beer', 'wine', 'drunk', 'vodka', 'whisky', 'cigarette', 'smoking', 'drug', 'drugs',
  // insults and unkind words
  'stupid', 'idiot', 'dumb', 'ugly', 'fat', 'loser', 'hate', 'shut',
  // adult, scary or rude
  'sex', 'sexy', 'naked', 'hell', 'devil', 'demon', 'poop', 'fart', 'butt',
];

/** Longest allowed word or phrase. */
export const PARTY_MAX_WORDS = 5;
export const PARTY_MAX_LENGTH = 32;
const SHAPE = /^[A-Za-z][A-Za-z' -]*[A-Za-z]$/;
const DIFFS = ['easy', 'medium', 'hard'] as const;

export const normaliseWord = (text: string): string =>
  text.toLowerCase().replace(/\s+/g, ' ').trim();

/** Banned words found in `text` (whole words only, so "skill" never matches "kill"). */
export function bannedWordsIn(text: string): string[] {
  const words = normaliseWord(text).split(/[^a-z']+/).filter(Boolean);
  return BANNED_WORDS.filter((b) => words.includes(b));
}

/** Problems in a party-words bank; empty means valid. */
export function checkPartyWords(words: readonly Question[]): string[] {
  const errors: string[] = [];
  const seen = new Map<string, string>();
  for (const q of words) {
    const at = `word "${q.id}"`;
    const text = q.prompt;
    if (!(PARTY_CATEGORIES as readonly string[]).includes(q.category)) {
      errors.push(`${at}: category "${q.category}" is not one of: ${PARTY_CATEGORIES.join(', ')}`);
    }
    if (q.difficulty === 'easy' && !PARTY_EASY_CATEGORIES.includes(q.category)) {
      errors.push(`${at}: easy words (ages 4-6) cannot be in "${q.category}"`);
    }
    if (!SHAPE.test(text) || text.length > PARTY_MAX_LENGTH) {
      errors.push(`${at}: "${text}" must be letters, spaces, hyphens or apostrophes (max ${PARTY_MAX_LENGTH})`);
    }
    if (text.split(/\s+/).length > PARTY_MAX_WORDS) {
      errors.push(`${at}: "${text}" has more than ${PARTY_MAX_WORDS} words`);
    }
    const banned = bannedWordsIn(text);
    if (banned.length) errors.push(`${at}: banned word(s) ${banned.join(', ')}`);
    const key = normaliseWord(text);
    const first = seen.get(key);
    if (first) errors.push(`${at}: duplicate word "${text}" (also ${first})`);
    else seen.set(key, q.id);
  }
  for (const [game, categories] of Object.entries(PARTY_GAME_CATEGORIES)) {
    for (const d of DIFFS) {
      const n = words.filter((q) => q.difficulty === d && categories.includes(q.category)).length;
      if (n < PARTY_MIN_PER_GAME_DIFFICULTY) {
        errors.push(`${game}: only ${n} ${d} words (need ${PARTY_MIN_PER_GAME_DIFFICULTY})`);
      }
    }
  }
  return errors;
}
