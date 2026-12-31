import type { ComponentType } from 'react';

export type Difficulty = 'easy' | 'medium' | 'hard';
export type AgeGroup = '4-6' | '7-9' | '10-12' | '13+' | 'adult';

export type GameCategory =
  'geography' | 'general' | 'board' | 'brain' | 'party' | 'arcade' | 'little';

export const GAME_CATEGORIES: readonly GameCategory[] = [
  'geography',
  'general',
  'board',
  'brain',
  'party',
  'arcade',
  'little',
];

export interface GameDefinition {
  id: string;
  name: string;
  category: GameCategory;
  status: 'playable' | 'planned';
  icon: string; // lucide-react icon name, resolved in components/icons
  description: string;
  minPlayers: number;
  maxPlayers: number;
  estMinutes: number;
  difficulty: 1 | 2 | 3;
  playMode: 'turn' | 'simultaneous';
  usesEducationEngine: boolean;
  /**
   * Setup offers "Play against the computer" (one seat becomes a bot player). The game's module
   * must then implement `selectBotAction`.
   */
  supportsBot?: boolean;
  load?: () => Promise<AnyGameModule>; // absent for planned games
}

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  colour: string;
  ageGroup: AgeGroup;
  createdAt: number;
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
  colour: string;
  ageGroup: AgeGroup;
  score: number;
  /** Undefined => guest (stats not saved). */
  profileId?: string;
  /** Manual difficulty override. For a bot: how strong it plays. */
  difficulty?: Difficulty;
  /**
   * Computer opponent (Phase 12). Never has a profile, is never written to history and never
   * gets stats; a game where every other player is a bot records no win (like solo).
   */
  bot?: boolean;
}

export type DifficultyMode = 'individual' | 'shared';

export interface GameSettings {
  difficultyMode: DifficultyMode;
  /** Used when difficultyMode is 'shared'. */
  sharedDifficulty: Difficulty;
  /** Snakes & Ladders: an exact roll is needed to finish. Copied from AppSettings when a game starts. */
  snakesExactRoll?: boolean;
}

export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [0, maxExclusive). */
  int(maxExclusive: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
}

export interface GameOutcome {
  /** Empty array means a draw with no winner. */
  winnerIds: string[];
  scores: Record<string, number>;
  /** Optional correct-answer tallies for quiz games. */
  correct?: Record<string, { correct: number; total: number }>;
  /** Optional natural per-game metric (fewest turns, best time...). */
  metricLabel?: string;
  metrics?: Record<string, number>;
  lowerIsBetter?: boolean;
  /**
   * Optional game variant (board size, grid...). Bests are kept per variant so a 4x3 and a
   * 6x5 Memory game never compete. Short and human-readable: it is shown on the leaderboard.
   */
  variant?: string;
}

export interface GameViewProps<S, A> {
  state: S;
  players: Player[];
  settings: GameSettings;
  currentPlayerId: string | null;
  /** Dispatch an action on behalf of a player. Returns false when rejected (e.g. out of turn). */
  dispatch: (playerId: string, action: A) => boolean;
  /** True while a platform dialog (pause, restart, exit) is open: timed views stop their clocks (Phases 11, 14). */
  paused?: boolean;
}

export interface GameModule<S, A> {
  createInitialState(ctx: { players: Player[]; settings: GameSettings; rng: Rng }): S;
  reducer(state: S, action: A, ctx: { rng: Rng }): S;
  /** Turn owner; null for simultaneous games or when nobody may act. */
  selectCurrentPlayerId(state: S): string | null;
  /** Live scores keyed by player id (drives the scoreboard). */
  selectScores(state: S): Record<string, number>;
  /** Null while playing. */
  selectResult(state: S): GameOutcome | null;
  /**
   * Only for games with `supportsBot`: the move the computer `player` makes now, or null when it
   * has nothing to do yet (for example while a move animation is pending). Pure; called by the
   * platform when the current player is a bot. Randomness comes from `rng` only.
   */
  selectBotAction?(state: S, ctx: { player: Player; rng: Rng }): A | null;
  Component: ComponentType<GameViewProps<S, A>>;
}

export interface GameParticipant {
  profileId: string;
  name: string;
  score: number;
  won: boolean;
  metric?: number;
}

export interface GameRecord {
  id: string;
  gameId: string;
  finishedAt: number;
  participants: GameParticipant[];
  metricLabel?: string;
  lowerIsBetter?: boolean;
  /** Copied from GameOutcome.variant. */
  variant?: string;
}

export interface ProfileStats {
  wins: number;
  games: number;
  points: number;
  /**
   * Best natural value (score, or metric when the game defines one), keyed by `bestKey`:
   * `gameId`, or `gameId:variant` when the game reports a variant.
   */
  bestByGame: Record<string, number>;
}

export type AppTheme = 'classic' | 'unicorn' | 'ocean' | 'minimal';
/** Scales all text and spacing: 87.5%, 100% or 112.5% of the normal size. */
export type TextSize = 'small' | 'normal' | 'large';

export interface AppSettings {
  /** Absent in older saves/backups; rendered as Classic. */
  theme?: AppTheme;
  /** Absent in older saves/backups; rendered as normal. */
  textSize?: TextSize;
  soundOn: boolean;
  volume: number; // 0..1
  reducedMotion: 'system' | 'on' | 'off';
  readAloud: boolean;
  difficultyMode: DifficultyMode;
  /** Snakes & Ladders: require an exact roll to finish. */
  snakesExactRoll: boolean;
}

/**
 * Type-erased module for registry/session plumbing, where S and A are unknown.
 * `any` is justified: S/A are invariant, so no stricter common type exists.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameModule = GameModule<any, any>;
