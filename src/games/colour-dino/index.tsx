import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { ColourView } from './ColourView';

export const colourDinoModule: GameModule<engine.ColourState, engine.ColourAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: ColourView,
};

export default colourDinoModule;
