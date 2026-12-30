import type { GameModule, Rng } from '@/core/types';
import * as engine from './engine';
import { SnlView } from './SnlView';
import { withTestDice } from './testDice';

/**
 * Production builds keep the plain reducer; the e2e build (`vite build --mode e2e`) swaps in a
 * wrapper that lets Playwright script the dice. `import.meta.env.MODE` is a build-time constant,
 * so the branch and the hook are removed from production bundles.
 */
const reducer: GameModule<engine.SnlState, engine.SnlAction>['reducer'] =
  import.meta.env.MODE === 'e2e'
    ? (state, action, ctx: { rng: Rng }) =>
        engine.reducer(state, action, { rng: withTestDice(ctx.rng) })
    : engine.reducer;

export const snakesAndLaddersModule: GameModule<engine.SnlState, engine.SnlAction> = {
  createInitialState: engine.createInitialState,
  reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: SnlView,
};

export default snakesAndLaddersModule;
