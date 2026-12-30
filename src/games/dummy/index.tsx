import type { GameModule } from '@/core/types';
import { DummyView } from './DummyView';
import * as engine from './engine';

/** Test-only game used to drive the session shell. Registered only in e2e builds. */
export const dummyModule: GameModule<engine.DummyState, engine.DummyAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  selectBotAction: engine.selectBotAction,
  Component: DummyView,
};

export default dummyModule;
