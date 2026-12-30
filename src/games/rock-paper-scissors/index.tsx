import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { RpsView } from './RpsView';

export const rockPaperScissorsModule: GameModule<engine.RpsState, engine.RpsAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: RpsView,
};

export default rockPaperScissorsModule;
