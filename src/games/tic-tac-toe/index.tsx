import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { TttView } from './TttView';

export const ticTacToeModule: GameModule<engine.TttState, engine.TttAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: TttView,
};

export default ticTacToeModule;
