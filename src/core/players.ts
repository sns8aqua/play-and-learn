import type { AgeGroup, Difficulty, Player } from './types';

export const MAX_NAME_LENGTH = 16;
export const MAX_PLAYERS = 4;

export const AGE_GROUPS: readonly { id: AgeGroup; label: string }[] = [
  { id: '4-6', label: '4–6' },
  { id: '7-9', label: '7–9' },
  { id: '10-12', label: '10–12' },
  { id: '13+', label: '13+' },
  { id: 'adult', label: 'Adult' },
];

export const PLAYER_COLOURS: readonly { id: string; label: string }[] = [
  { id: '#ef4444', label: 'Red' },
  { id: '#3b82f6', label: 'Blue' },
  { id: '#10b981', label: 'Green' },
  { id: '#f59e0b', label: 'Orange' },
  { id: '#8b5cf6', label: 'Purple' },
  { id: '#ec4899', label: 'Pink' },
  { id: '#06b6d4', label: 'Teal' },
  { id: '#84cc16', label: 'Lime' },
];

export const AVATARS: readonly string[] = [
  '🦊',
  '🐼',
  '🦁',
  '🐯',
  '🐸',
  '🐙',
  '🦄',
  '🐧',
  '🐢',
  '🦉',
  '🐬',
  '🚀',
];

export const BOT_NAME = 'Computer';
export const BOT_AVATAR = '🤖';
export const BOT_ID = 'computer';

/** The computer opponent's seat: a free colour, the chosen strength, never a profile. */
export function createBotPlayer(level: Difficulty, takenColours: readonly string[]): Player {
  return {
    id: BOT_ID,
    name: BOT_NAME,
    avatar: BOT_AVATAR,
    colour: nextFreeColour(takenColours),
    ageGroup: 'adult',
    score: 0,
    difficulty: level,
    bot: true,
  };
}

/** Lineup limits for the human seats when one seat is taken by the computer. */
export function humanLimits(limits: PlayerLimits, withBot: boolean): PlayerLimits {
  if (!withBot) return limits;
  return { min: Math.max(1, limits.min - 1), max: Math.max(1, limits.max - 1) };
}

export const colourLabel = (id: string): string =>
  PLAYER_COLOURS.find((c) => c.id === id)?.label ?? id;

/** First palette colour not in `taken`, or the first colour if all are used. */
export function nextFreeColour(taken: readonly string[]): string {
  return (PLAYER_COLOURS.find((c) => !taken.includes(c.id)) ?? PLAYER_COLOURS[0]!).id;
}

export type IssueCode =
  'too-few' | 'too-many' | 'empty-name' | 'name-too-long' | 'duplicate-name' | 'duplicate-colour';

export interface ValidationIssue {
  code: IssueCode;
  message: string;
  playerId?: string;
}

export interface PlayerLimits {
  min: number;
  max: number;
}

type Candidate = Pick<Player, 'id' | 'name' | 'colour'>;

export const normaliseName = (name: string): string => name.trim().replace(/\s+/g, ' ');

export function validateName(name: string): ValidationIssue | null {
  const n = normaliseName(name);
  if (n.length === 0) return { code: 'empty-name', message: 'Every player needs a name.' };
  if (n.length > MAX_NAME_LENGTH) {
    return { code: 'name-too-long', message: `Names can be up to ${MAX_NAME_LENGTH} letters.` };
  }
  return null;
}

/** Validates a lineup. Empty result means the lineup is valid. */
export function validatePlayers(
  players: readonly Candidate[],
  limits: PlayerLimits = { min: 2, max: MAX_PLAYERS },
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (players.length < limits.min) {
    const need = limits.min - players.length;
    issues.push({
      code: 'too-few',
      message: `Add ${need} more ${need === 1 ? 'player' : 'players'} (at least ${limits.min} needed).`,
    });
  }
  if (players.length > limits.max) {
    issues.push({
      code: 'too-many',
      message: `Too many players: this game allows up to ${limits.max}.`,
    });
  }
  const names = new Map<string, string>();
  const colours = new Map<string, string>();
  for (const p of players) {
    const nameIssue = validateName(p.name);
    if (nameIssue) {
      issues.push({ ...nameIssue, playerId: p.id });
      continue;
    }
    const key = normaliseName(p.name).toLowerCase();
    if (names.has(key)) {
      issues.push({
        code: 'duplicate-name',
        message: `Two players are called "${normaliseName(p.name)}". Names must be different.`,
        playerId: p.id,
      });
    }
    names.set(key, p.id);
  }
  for (const p of players) {
    if (colours.has(p.colour)) {
      issues.push({
        code: 'duplicate-colour',
        message: `Two players share the colour ${colourLabel(p.colour)}. Pick different colours.`,
        playerId: p.id,
      });
    }
    colours.set(p.colour, p.id);
  }
  return issues;
}
