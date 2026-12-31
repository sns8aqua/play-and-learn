import { Button } from '@/components/Button';
import { GRID_SIZES } from './data/grids';

/** First step of every game: the first player picks the grid for everyone. */
export function GridPicker({
  playerName,
  onPick,
}: {
  playerName: string | null;
  onPick: (sizeId: string) => void;
}) {
  return (
    <section aria-label="Grid size" className="mx-auto flex w-full max-w-md flex-col gap-3">
      <h2 className="text-center text-xl font-bold sm:text-2xl">Pick a puzzle size</h2>
      <p className="text-center text-muted">
        {playerName ? `${playerName} chooses for everyone.` : 'Choose how big the puzzle is.'}{' '}
        Everyone solves the same puzzle, one after another.
      </p>
      <div role="group" aria-label="Sizes" className="grid grid-cols-2 gap-3">
        {GRID_SIZES.map((size) => (
          <Button
            key={size.id}
            variant="secondary"
            className="h-auto flex-col py-3"
            onClick={() => onPick(size.id)}
          >
            <span>{size.label}</span>
            <span className="text-sm font-normal">
              {size.n}×{size.n} · {size.n * size.n - 1} tiles
            </span>
          </Button>
        ))}
      </div>
    </section>
  );
}
