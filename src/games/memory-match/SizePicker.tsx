import { Button } from '@/components/Button';
import { BOARD_SIZES, pairsOf } from './data/cards';

/** First step of every game: the first player picks how many cards to play with. */
export function SizePicker({
  playerName,
  onPick,
}: {
  playerName: string | null;
  onPick: (sizeId: string) => void;
}) {
  return (
    <section aria-label="Board size" className="mx-auto flex w-full max-w-md flex-col gap-3">
      <h2 className="text-center text-xl font-bold sm:text-2xl">Pick a board size</h2>
      <p className="text-center text-slate-600">
        {playerName ? `${playerName} chooses for everyone.` : 'Choose how many cards to play with.'}
      </p>
      <div role="group" aria-label="Sizes" className="grid grid-cols-2 gap-3">
        {BOARD_SIZES.map((size) => (
          <Button
            key={size.id}
            variant="secondary"
            className="h-auto flex-col py-3"
            onClick={() => onPick(size.id)}
          >
            <span>{size.label}</span>
            <span className="text-sm font-normal">
              {size.cols}×{size.rows} · {pairsOf(size)} pairs
            </span>
          </Button>
        ))}
      </div>
    </section>
  );
}
