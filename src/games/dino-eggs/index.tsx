import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { EggView } from './EggView';

export const dinoEggsModule: GameModule<engine.EggState, engine.EggAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: EggView,
};

export default dinoEggsModule;
