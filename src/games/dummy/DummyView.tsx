import type { GameViewProps } from '@/core/types';
import { Button } from '@/components/Button';
import type * as engine from './engine';

export function DummyView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<engine.DummyState, engine.DummyAction>) {
  const current = players.find((p) => p.id === currentPlayerId);
  const other = players.find((p) => p.id !== currentPlayerId);
  return (
    <div className="flex flex-col items-center gap-3">
      <p>Turns taken: {state.taken}</p>
      {current && (
        <Button onClick={() => dispatch(current.id, { type: 'draw' })}>
          Draw for {current.name}
        </Button>
      )}
      {other && (
        <Button variant="secondary" onClick={() => dispatch(other.id, { type: 'draw' })}>
          Draw for {other.name} (test: out of turn)
        </Button>
      )}
    </div>
  );
}
