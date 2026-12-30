import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { MemView } from './MemView';

export const memoryMatchModule: GameModule<engine.MemState, engine.MemAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: MemView,
};

export default memoryMatchModule;
