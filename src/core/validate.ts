import type {
  AgeGroup,
  AppSettings,
  AppTheme,
  Difficulty,
  GameParticipant,
  GameRecord,
  Profile,
  ProfileStats,
  TextSize,
} from './types';
import { MAX_DAY_MS, MAX_GAMES_PER_DAY, MAX_PLAYS, type DayUsage, type UsageData } from './usage';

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

export const isTextSize = (v: unknown): v is TextSize =>
  v === 'small' || v === 'normal' || v === 'large';

export function isAppSettings(v: unknown): v is AppSettings {
  return (
    isObject(v) &&
    (v.theme === undefined || isAppTheme(v.theme)) &&
    (v.textSize === undefined || isTextSize(v.textSize)) &&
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

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const isCount = (v: unknown, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;

function isDayUsage(v: unknown): v is DayUsage {
  if (!isObject(v) || !isCount(v.ms, MAX_DAY_MS) || !isObject(v.games)) return false;
  const entries = Object.entries(v.games);
  return (
    entries.length <= MAX_GAMES_PER_DAY &&
    entries.every(
      ([id, g]) =>
        id.length > 0 &&
        id.length <= 64 &&
        isObject(g) &&
        isCount(g.plays, MAX_PLAYS) &&
        isCount(g.ms, MAX_DAY_MS),
    )
  );
}

export function isUsageData(v: unknown): v is UsageData {
  if (!isObject(v) || !isObject(v.days)) return false;
  const entries = Object.entries(v.days);
  return entries.length <= 10 && entries.every(([k, d]) => DAY_KEY.test(k) && isDayUsage(d));
}
