import type { GameModule } from '@/core/types';
import { engine, type TriviaAction, type TriviaState } from './engine';
import { TriviaView } from './TriviaView';

export const triviaBattleModule: GameModule<TriviaState, TriviaAction> = {
  ...engine,
  Component: TriviaView,
};

export default triviaBattleModule;
