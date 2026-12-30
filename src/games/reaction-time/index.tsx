import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { ReactionView } from './ReactionView';

export const reactionTimeModule: GameModule<engine.ReactionState, engine.ReactionAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: ReactionView,
};

export default reactionTimeModule;
