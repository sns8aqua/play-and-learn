import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { MatchView } from './MatchView';

export const dinoMatchModule: GameModule<engine.MatchState, engine.MatchAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: MatchView,
};

export default dinoMatchModule;
