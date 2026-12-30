import { render } from '@testing-library/react';
import { useReducer, useRef } from 'react';
import { createRng } from '@/core/rng';
import type { GameModule, GameSettings, Player } from '@/core/types';

const DEFAULT_SETTINGS: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };

/**
 * Renders a game module's view with a minimal in-memory session (seeded rng, turn guard), for RTL
 * tests that live inside a game folder (games may not import the platform session).
 */
export function renderModule<S, A>(
  module: GameModule<S, A>,
  players: Player[],
  {
    seed = 1,
    settings = DEFAULT_SETTINGS,
    paused = false,
  }: { seed?: number; settings?: GameSettings; paused?: boolean } = {},
) {
  const rng = createRng(seed);
  const box: { state: S } = { state: module.createInitialState({ players, settings, rng }) };

  function Harness() {
    const ref = useRef(box);
    const [, rerender] = useReducer((n: number) => n + 1, 0);
    const state = ref.current.state;
    const current = module.selectCurrentPlayerId(state);
    const dispatch = (playerId: string, action: A) => {
      const now = module.selectCurrentPlayerId(ref.current.state);
      if (module.selectResult(ref.current.state)) return false;
      if (now !== null && now !== playerId) return false;
      ref.current.state = module.reducer(ref.current.state, action, { rng });
      rerender();
      return true;
    };
    const View = module.Component;
    return (
      <View
        state={state}
        players={players}
        settings={settings}
        currentPlayerId={current}
        dispatch={dispatch}
        paused={paused}
      />
    );
  }

  const utils = render(<Harness />);
  return {
    ...utils,
    state: () => box.state,
    result: () => module.selectResult(box.state),
  };
}
