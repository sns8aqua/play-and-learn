import type { GameModule } from '@/core/types';
import { engine, type OddAction, type OddState } from './engine';
import { OddView } from './OddView';

export const oddOneOutModule: GameModule<OddState, OddAction> = {
  ...engine,
  Component: OddView,
};

export default oddOneOutModule;
