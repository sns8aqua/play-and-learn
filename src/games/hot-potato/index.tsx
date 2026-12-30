import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { HotPotatoView } from './HotPotatoView';

export const hotPotatoModule: GameModule<engine.HotPotatoState, engine.HotPotatoAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: HotPotatoView,
};

export default hotPotatoModule;
