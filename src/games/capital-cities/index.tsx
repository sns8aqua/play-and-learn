import type { GameModule } from '@/core/types';
import { CapitalView } from './CapitalView';
import { engine, type CapitalAction, type CapitalState } from './engine';

export const capitalCitiesModule: GameModule<CapitalState, CapitalAction> = {
  ...engine,
  Component: CapitalView,
};

export default capitalCitiesModule;
