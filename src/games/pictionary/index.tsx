import type { GameModule } from '@/core/types';
import { engine, type PictionaryAction, type PictionaryState } from './engine';
import { PictionaryView } from './PictionaryView';

export const pictionaryModule: GameModule<PictionaryState, PictionaryAction> = {
  ...engine,
  Component: PictionaryView,
};

export default pictionaryModule;
