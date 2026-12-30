import type { GameModule } from '@/core/types';
import { engine, type ScienceAction, type ScienceState } from './engine';
import { ScienceView } from './ScienceView';

export const scienceQuizModule: GameModule<ScienceState, ScienceAction> = {
  ...engine,
  Component: ScienceView,
};

export default scienceQuizModule;
