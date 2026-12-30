import type { GameModule } from '@/core/types';
import { engine, type TfAction, type TfState } from './engine';
import { TrueOrFalseView } from './TrueOrFalseView';

export const trueOrFalseModule: GameModule<TfState, TfAction> = {
  ...engine,
  Component: TrueOrFalseView,
};

export default trueOrFalseModule;
