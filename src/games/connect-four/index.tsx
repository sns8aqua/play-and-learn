import type { GameModule } from '@/core/types';
import { selectBotAction } from './ai';
import { ConnectFourView } from './ConnectFourView';
import * as engine from './engine';

export const connectFourModule: GameModule<engine.C4State, engine.C4Action> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  selectBotAction,
  Component: ConnectFourView,
};

export default connectFourModule;
