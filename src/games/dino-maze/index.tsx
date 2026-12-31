import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { MazeView } from './MazeView';

export const dinoMazeModule: GameModule<engine.MazeState, engine.MazeAction> = {
  createInitialState: engine.createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: MazeView,
};

export default dinoMazeModule;
