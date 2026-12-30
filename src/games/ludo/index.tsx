import type { GameModule, Rng } from '@/core/types';
import * as engine from './engine';
import { LudoView } from './LudoView';
import { withTestDice } from './testDice';

/**
 * Production builds keep the plain reducer; the e2e build (`vite build --mode e2e`) lets
 * Playwright script the dice (ARCHITECTURE 10b). The branch is a build-time constant, so the
 * hook is removed from production bundles.
 */
const reducer: GameModule<engine.LudoState, engine.LudoAction>['reducer'] =
  import.meta.env.MODE === 'e2e'
    ? (state, action, ctx: { rng: Rng }) =>
        engine.reducer(state, action, { rng: withTestDice(ctx.rng) })
    : engine.reducer;

export const ludoModule: GameModule<engine.LudoState, engine.LudoAction> = {
  createInitialState: engine.createInitialState,
  reducer,
  selectCurrentPlayerId: engine.selectCurrentPlayerId,
  selectScores: engine.selectScores,
  selectResult: engine.selectResult,
  Component: LudoView,
};

export default ludoModule;
