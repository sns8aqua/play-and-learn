import type { GameModule } from '@/core/types';
import { engine, type GuessAction, type GuessState } from './engine';
import { GuessView } from './GuessView';

export const guessTheCountryModule: GameModule<GuessState, GuessAction> = {
  ...engine,
  Component: GuessView,
};

export default guessTheCountryModule;
