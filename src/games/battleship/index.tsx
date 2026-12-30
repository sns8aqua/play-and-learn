import type { GameModule } from '@/core/types';
import { BattleshipView } from './BattleshipView';
import * as engine from './engine';

export const battleshipModule: GameModule<engine.BattleshipState, engine.BattleshipAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: BattleshipView,
};

export default battleshipModule;
