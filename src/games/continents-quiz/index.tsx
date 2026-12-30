import type { GameModule } from '@/core/types';
import { ContinentsView } from './ContinentsView';
import { engine, type ContinentsAction, type ContinentsState } from './engine';

export const continentsQuizModule: GameModule<ContinentsState, ContinentsAction> = {
  ...engine,
  Component: ContinentsView,
};

export default continentsQuizModule;
