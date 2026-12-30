import type { GameModule } from '@/core/types';
import { engine, type FlagAction, type FlagState } from './engine';
import { FlagView } from './FlagView';

export const flagChallengeModule: GameModule<FlagState, FlagAction> = {
  ...engine,
  Component: FlagView,
};

export default flagChallengeModule;
