import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { BubbleView } from './BubbleView';

export const bubblePopModule: GameModule<engine.BubbleState, engine.BubbleAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: BubbleView,
};

export default bubblePopModule;
