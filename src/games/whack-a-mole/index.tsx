import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { WhackView } from './WhackView';

export const whackAMoleModule: GameModule<engine.WhackState, engine.WhackAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: WhackView,
};

export default whackAMoleModule;
