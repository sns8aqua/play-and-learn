import type {
  AgeGroup,
  AppSettings,
  AppTheme,
  Difficulty,
  GameParticipant,
  GameRecord,
  Profile,
  ProfileStats,
} from './types';

export const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const AGE_GROUPS: readonly string[] = ['4-6', '7-9', '10-12', '13+', 'adult'];
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export const isAgeGroup = (v: unknown): v is AgeGroup => isStr(v) && AGE_GROUPS.includes(v);
export const isDifficulty = (v: unknown): v is Difficulty =>
  v === 'easy' || v === 'medium' || v === 'hard';

export function isProfile(v: unknown): v is Profile {
  return (
    isObject(v) &&
    isStr(v.id) &&
    isStr(v.name) &&
    v.name.trim().length > 0 &&
    isStr(v.avatar) &&
    isStr(v.colour) &&
    isAgeGroup(v.ageGroup) &&
    isNum(v.createdAt)
  );
}

export const isProfileList = (v: unknown): v is Profile[] => Array.isArray(v) && v.every(isProfile);

export const isAppTheme = (v: unknown): v is AppTheme =>
  v === 'classic' || v === 'unicorn' || v === 'ocean' || v === 'minimal';

export function isAppSettings(v: unknown): v is AppSettings {
  return (
    isObject(v) &&
    (v.theme === undefined || isAppTheme(v.theme)) &&
    typeof v.soundOn === 'boolean' &&
    isNum(v.volume) &&
    v.volume >= 0 &&
    v.volume <= 1 &&
    (v.reducedMotion === 'system' || v.reducedMotion === 'on' || v.reducedMotion === 'off') &&
    typeof v.readAloud === 'boolean' &&
    (v.difficultyMode === 'individual' || v.difficultyMode === 'shared') &&
    typeof v.snakesExactRoll === 'boolean'
  );
}

/** Variants are short labels such as `4x3`; anything else in a save or backup is rejected. */
export const MAX_VARIANT_LENGTH = 24;
export const isVariant = (v: unknown): v is string =>
  isStr(v) && v.length > 0 && v.length <= MAX_VARIANT_LENGTH && /^[\w .-]+$/.test(v);

function isParticipant(v: unknown): v is GameParticipant {
  return (
    isObject(v) &&
    isStr(v.profileId) &&
    isStr(v.name) &&
    isNum(v.score) &&
    typeof v.won === 'boolean' &&
    (v.metric === undefined || isNum(v.metric))
  );
}

export function isGameRecord(v: unknown): v is GameRecord {
  return (
    isObject(v) &&
    isStr(v.id) &&
    isStr(v.gameId) &&
    isNum(v.finishedAt) &&
    Array.isArray(v.participants) &&
    v.participants.every(isParticipant) &&
    (v.metricLabel === undefined || isStr(v.metricLabel)) &&
    (v.lowerIsBetter === undefined || typeof v.lowerIsBetter === 'boolean') &&
    (v.variant === undefined || isVariant(v.variant))
  );
}

function isStats(v: unknown): v is ProfileStats {
  return (
    isObject(v) &&
    isNum(v.wins) &&
    isNum(v.games) &&
    isNum(v.points) &&
    isObject(v.bestByGame) &&
    Object.values(v.bestByGame).every(isNum)
  );
}

export interface HistoryData {
  records: GameRecord[];
  aggregates: Record<string, ProfileStats>;
}

export function isHistoryData(v: unknown): v is HistoryData {
  return (
    isObject(v) &&
    Array.isArray(v.records) &&
    v.records.every(isGameRecord) &&
    isObject(v.aggregates) &&
    Object.values(v.aggregates).every(isStats)
  );
}
