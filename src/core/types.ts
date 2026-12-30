export type Difficulty = 'easy' | 'medium' | 'hard';
export type AgeGroup = '4-6' | '7-9' | '10-12' | '13+' | 'adult';

export type GameCategory = 'geography' | 'general' | 'board' | 'brain' | 'party' | 'arcade';

export const GAME_CATEGORIES: readonly GameCategory[] = [
  'geography',
  'general',
  'board',
  'brain',
  'party',
  'arcade',
];

/** Placeholder until Phase 2 defines the real game module contract. */
export type GameModule = unknown;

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
  load?: () => Promise<GameModule>; // absent for planned games
}
