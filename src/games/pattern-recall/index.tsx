import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { RecallView } from './RecallView';

export const patternRecallModule: GameModule<engine.RecallState, engine.RecallAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: RecallView,
};

export default patternRecallModule;
