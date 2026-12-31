import { Button } from '@/components/Button';
import type { GameViewProps } from '@/core/types';
import { useSound } from '@/platform/sound/useSound';
import { Column } from './Column';
import { DiscFace, type DiscMark } from './Disc';
import { onColumnKeys } from './keys';
import { COLUMNS, ROUNDS, WINS_NEEDED, isColumnFull, type C4Action, type C4State } from './engine';

const COLUMN_IDS = Array.from({ length: COLUMNS }, (_, c) => c);

/** Board of seven drop columns, the disc legend and the round result. */
export function ConnectFourView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<C4State, C4Action>) {
  const { play } = useSound();
  const byId = new Map(players.map((p) => [p.id, p]));
  const markOf = (id: string): DiscMark => (id === state.order[0] ? 'star' : 'heart');
  const current = currentPlayerId ? byId.get(currentPlayerId) : undefined;
  // The computer plays through the platform; people never drop a disc for it.
  const mover = current && !current.bot ? current : undefined;
  const rr = state.roundResult;
  const roundWinner = rr?.winnerId ? byId.get(rr.winnerId) : undefined;
  const lastRound =
    !!rr && (Object.values(state.wins).some((w) => w >= WINS_NEEDED) || state.round >= ROUNDS);
  const lastBy = state.last ? byId.get(state.last.playerId) : undefined;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4">
      <p className="text-center font-bold text-slate-600">
        Round {state.round} of {ROUNDS} (first to {WINS_NEEDED} wins)
      </p>
      <ul aria-label="Discs" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
        {state.order.map((id) => {
          const p = byId.get(id)!;
          return (
            <li key={id} className="flex items-center gap-2 font-bold">
              <span className="block size-7 shrink-0">
                <DiscFace mark={markOf(id)} colour={p.colour} small />
              </span>
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {markOf(id) === 'star' ? 'Star' : 'Heart'} = {p.name}
              </span>
            </li>
          );
        })}
      </ul>
      <div
        role="group"
        aria-label="Board"
        onKeyDown={onColumnKeys}
        className="flex rounded-2xl bg-blue-700 shadow-card ring-4 ring-blue-700"
      >
        {COLUMN_IDS.map((c) => (
          <Column
            key={c}
            column={c}
            board={state.board}
            last={state.last}
            winLine={rr?.line ?? null}
            byId={byId}
            markOf={markOf}
            disabled={!mover || !!rr || isColumnFull(state.board, c)}
            onDrop={() => {
              if (!mover) return;
              play('tap');
              dispatch(mover.id, { type: 'drop', column: c });
            }}
          />
        ))}
      </div>
      <p aria-live="polite" className="min-h-6 text-center font-bold text-slate-700">
        {state.last && lastBy
          ? `${lastBy.name} dropped a disc in column ${state.last.column + 1}.`
          : 'Drop a disc into a column. Four in a row, column or diagonal wins.'}
      </p>
      {rr && (
        <section
          aria-label="Round result"
          className="flex flex-col items-center gap-3 rounded-2xl bg-amber-50 p-4 ring-2 ring-amber-500"
        >
          <h3 className="text-xl font-bold sm:text-2xl">
            {roundWinner ? `${roundWinner.name} wins the round!` : 'This round is a draw.'}
          </h3>
          {/* Between rounds nobody is on turn, so whoever holds the device continues. */}
          <Button onClick={() => dispatch(state.order[state.turn], { type: 'nextRound' })}>
            {lastRound ? 'See results' : 'Next round'}
          </Button>
        </section>
      )}
    </div>
  );
}
