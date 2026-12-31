import { motion } from 'framer-motion';
import { Circle, X } from 'lucide-react';
import { Button } from '@/components/Button';
import type { GameViewProps, Player } from '@/core/types';
import { useMotionProps } from '@/platform/motion/useMotion';
import { useSound } from '@/platform/sound/useSound';
import { ROUNDS, type TttAction, type TttState } from './engine';

function Mark({ symbol, colour, size }: { symbol: 'X' | 'O'; colour: string; size: number }) {
  const Icon = symbol === 'X' ? X : Circle;
  return <Icon aria-hidden size={size} strokeWidth={4} style={{ color: colour }} />;
}

/** A mark that stamps onto the board: it spins in from small and settles with a bounce. */
function PlacedMark(props: { symbol: 'X' | 'O'; colour: string; size: number }) {
  const motionProps = useMotionProps();
  return (
    <motion.span
      className="flex"
      initial={{ scale: 0, rotate: -90, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      {...motionProps}
    >
      <Mark {...props} />
    </motion.span>
  );
}

function Cell({
  index,
  owner,
  symbol,
  highlight,
  disabled,
  onClick,
}: {
  index: number;
  owner: Player | undefined;
  symbol: 'X' | 'O' | null;
  highlight: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const where = `Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}`;
  return (
    <button
      type="button"
      aria-label={owner && symbol ? `${where}, ${symbol} by ${owner.name}` : `${where}, empty`}
      disabled={disabled}
      onClick={onClick}
      className={`flex aspect-square min-h-20 items-center justify-center rounded-2xl bg-white shadow-card ring-2 pal-lift transition-colors enabled:hover:bg-brand-50 disabled:cursor-default ${
        highlight ? 'pal-win-cell ring-4 ring-green-600' : 'ring-slate-300'
      }`}
    >
      {owner && symbol && <PlacedMark symbol={symbol} colour={owner.colour} size={48} />}
    </button>
  );
}

export function TttView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<TttState, TttAction>) {
  const { play } = useSound();
  const byId = new Map(players.map((p) => [p.id, p]));
  const symbolOf = (id: string): 'X' | 'O' => (id === state.order[0] ? 'X' : 'O');
  const current = currentPlayerId ? byId.get(currentPlayerId) : undefined;
  // The computer plays through the platform; people never place a mark for it.
  const mover = current && !current.bot ? current : undefined;
  const rr = state.roundResult;
  const roundWinner = rr?.winnerId ? byId.get(rr.winnerId) : undefined;
  const lastRound =
    !!rr && (Object.values(state.wins).some((w) => w >= 2) || state.round >= ROUNDS);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <p className="text-center font-bold text-slate-600">
        Round {state.round} of {ROUNDS} (first to 2 wins)
      </p>
      <ul aria-label="Symbols" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
        {state.order.map((id) => {
          const p = byId.get(id)!;
          return (
            <li key={id} className="flex items-center gap-2 font-bold">
              <Mark symbol={symbolOf(id)} colour={p.colour} size={24} />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {symbolOf(id)} = {p.name}
              </span>
            </li>
          );
        })}
      </ul>
      <div role="group" aria-label="Board" className="grid grid-cols-3 gap-3">
        {state.board.map((owner, i) => (
          <Cell
            key={i}
            index={i}
            owner={owner ? byId.get(owner) : undefined}
            symbol={owner ? symbolOf(owner) : null}
            highlight={!!rr?.line?.includes(i)}
            disabled={!!rr || owner !== null || !mover}
            onClick={() => {
              if (!mover) return;
              play('tap');
              dispatch(mover.id, { type: 'place', cell: i });
            }}
          />
        ))}
      </div>
      {rr && (
        <section
          aria-label="Round result"
          aria-live="polite"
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
