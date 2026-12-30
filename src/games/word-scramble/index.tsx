import type { GameModule } from '@/core/types';
import { engine, type WordAction, type WordState } from './engine';
import { WordView } from './WordView';

export const wordScrambleModule: GameModule<WordState, WordAction> = {
  ...engine,
  Component: WordView,
};

export default wordScrambleModule;
