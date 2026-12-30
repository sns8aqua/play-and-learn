import { HandoffScreen } from '@/components/HandoffScreen';
import type { GameViewProps } from '@/core/types';
import { BattleScreen } from './BattleScreen';
import type { BattleshipAction, BattleshipState } from './engine';
import { FleetPicker } from './FleetPicker';
import { PlacementScreen } from './PlacementScreen';

/**
 * Hidden information on one shared screen: while the device changes hands only the cover is
 * rendered, and a player's screen shows their own fleet plus what their own shots found.
 * The other fleet is never rendered (sunk ships excepted), so it is never in the DOM.
 */
export function BattleshipView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<BattleshipState, BattleshipAction>) {
  const me = players.find((p) => p.id === currentPlayerId);
  const opponent = players.find((p) => p.id !== currentPlayerId);
  if (!me || !opponent) return null;
  if (state.phase === 'fleet') return <FleetPicker player={me} dispatch={dispatch} />;
  if (state.covered) {
    const firstShot = state.phase === 'battle' && state.shots[opponent.id]!.length === 0;
    const message =
      state.phase === 'place'
        ? 'Place your fleet in secret. Everyone else, look away!'
        : firstShot
          ? 'Both fleets are ready. Everyone else, look away!'
          : `${opponent.name} has fired. Everyone else, look away!`;
    return (
      <HandoffScreen
        key={`${state.phase}-${me.id}`}
        player={me}
        message={message}
        readyLabel={`I'm ${me.name}, show my board`}
        onReady={() => dispatch(me.id, { type: 'reveal' })}
      />
    );
  }
  // Keyed by player so private screen state (selected ship, aim) never carries over.
  return state.phase === 'place' ? (
    <PlacementScreen key={me.id} state={state} me={me} dispatch={dispatch} />
  ) : (
    <BattleScreen key={me.id} state={state} me={me} opponent={opponent} dispatch={dispatch} />
  );
}
