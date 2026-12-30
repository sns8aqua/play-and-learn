import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { SlideView } from './SlideView';

export const slidingPuzzleModule: GameModule<engine.SlideState, engine.SlideAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: SlideView,
};

export default slidingPuzzleModule;
