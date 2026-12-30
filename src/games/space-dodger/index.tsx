import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { DodgerView } from './DodgerView';

export const spaceDodgerModule: GameModule<engine.DodgerState, engine.DodgerAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: DodgerView,
};

export default spaceDodgerModule;
