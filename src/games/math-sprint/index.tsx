import type { GameModule } from '@/core/types';
import * as engine from './engine';
import { MathView } from './MathView';
import { withTestRoundSeconds } from './testRound';

/**
 * Production builds keep the plain engine; the e2e build (`vite build --mode e2e`) lets Playwright
 * shorten the rounds. `import.meta.env.MODE` is a build-time constant, so the branch and the hook
 * are removed from production bundles (same pattern as the Snakes and Ladders dice hook).
 */
const createInitialState: GameModule<engine.MathState, engine.MathAction>['createInitialState'] =
  import.meta.env.MODE === 'e2e'
    ? (ctx) => withTestRoundSeconds(engine.createInitialState(ctx))
    : engine.createInitialState;

export const mathSprintModule: GameModule<engine.MathState, engine.MathAction> = {
  createInitialState,
  reducer: engine.reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: MathView,
};

export default mathSprintModule;
