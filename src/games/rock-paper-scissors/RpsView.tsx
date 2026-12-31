import { Button } from '@/components/Button';
import { HiddenChoiceRound } from '@/components/HiddenChoiceRound';
import type { GameViewProps, Player } from '@/core/types';
import {
  BEST_OF_OPTIONS,
  lastRound,
  matchDecided,
  winsNeeded,
  type Hand,
  type RpsAction,
  type RpsState,
} from './engine';
import { HandBadge, HandPicker } from './hands';

function LengthPicker({ onPick }: { onPick: (bestOf: number) => void }) {
  return (
    <section aria-label="Match length" className="mx-auto flex w-full max-w-md flex-col gap-3">
      <h2 className="text-center text-xl font-bold sm:text-2xl">How long should the match be?</h2>
      <p className="text-center text-muted">Ties are played again and do not count.</p>
      <div role="group" aria-label="Match lengths" className="grid grid-cols-2 gap-3">
        {BEST_OF_OPTIONS.map((bestOf) => (
          <Button
            key={bestOf}
            variant="secondary"
            className="h-auto flex-col py-3"
            onClick={() => onPick(bestOf)}
          >
            <span>Best of {bestOf}</span>
            <span className="text-sm font-normal">First to {winsNeeded(bestOf)} wins</span>
          </Button>
        ))}
      </div>
    </section>
  );
}

function Reveal({
  state,
  players,
  onNext,
}: {
  state: RpsState;
  players: Player[];
  onNext: () => void;
}) {
  const round = lastRound(state)!;
  const winner = players.find((p) => p.id === round.winnerId);
  return (
    <section
      aria-label="Round result"
      aria-live="polite"
      className="mx-auto flex w-full max-w-md flex-col items-center gap-4 rounded-2xl bg-amber-50 p-4 text-center text-slate-900 ring-2 ring-amber-500"
    >
      <ul className="grid w-full gap-3 sm:grid-cols-2">
        {state.order.map((id) => {
          const player = players.find((p) => p.id === id)!;
          return (
            <li
              key={id}
              className="flex flex-col items-center gap-1 rounded-2xl bg-white p-3"
              style={{ borderTop: `6px solid ${player.colour}` }}
            >
              <span className="font-bold [overflow-wrap:anywhere]">{player.name}</span>
              <HandBadge hand={round.picks[id] as Hand} />
            </li>
          );
        })}
      </ul>
      <h3 className="text-xl font-bold sm:text-2xl">
        {winner ? `${winner.name} wins the round!` : "It's a tie! Play that round again."}
      </h3>
      <Button autoFocus onClick={onNext}>
        {matchDecided(state) ? 'See results' : 'Next round'}
      </Button>
    </section>
  );
}

export function RpsView({ state, players, dispatch }: GameViewProps<RpsState, RpsAction>) {
  const ordered = state.order.map((id) => players.find((p) => p.id === id)!);
  const actor = state.order[0];
  const act = (action: RpsAction) => dispatch(actor, action);

  if (state.phase === 'length' || !state.bestOf) {
    return <LengthPicker onPick={(bestOf) => act({ type: 'chooseLength', bestOf })} />;
  }
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <p className="text-center font-bold text-muted">
        Round {state.rounds.length + (state.phase === 'choose' ? 1 : 0)} · best of {state.bestOf}{' '}
        (first to {winsNeeded(state.bestOf)} wins)
      </p>
      {state.phase === 'choose' && (
        <HiddenChoiceRound<Hand>
          // A fresh component per round, so no pick from an earlier round survives in memory.
          key={state.rounds.length}
          players={ordered}
          renderChoice={(player, submit) => <HandPicker player={player} onPick={submit} />}
          onComplete={(picks) => act({ type: 'reveal', picks })}
        />
      )}
      {state.phase === 'reveal' && (
        <Reveal state={state} players={players} onNext={() => act({ type: 'next' })} />
      )}
    </div>
  );
}
