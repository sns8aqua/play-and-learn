import { Button } from '@/components/Button';
import { TILE_ART } from './art';
import { TILES } from './data/tiles';

interface TileProps {
  index: number;
  lit: boolean;
  /** Reduced motion: positions (1-based) of this tile in the pattern, shown as numbers. */
  order: number[];
  interactive: boolean;
  onPress: (index: number) => void;
}

function RecallTile({ index, lit, order, interactive, onPress }: TileProps) {
  const art = TILE_ART[TILES[index]!];
  const Icon = art.icon;
  const strong = lit || order.length > 0;
  const label = [
    art.name,
    order.length ? `number ${order.join(' and ')} in the pattern` : '',
    lit ? 'lit' : '',
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <button
      type="button"
      aria-label={label}
      // aria-disabled (not disabled) keeps keyboard focus on the tile while the pattern plays.
      aria-disabled={!interactive}
      data-lit={lit}
      onClick={() => interactive && onPress(index)}
      className={`relative flex aspect-square min-h-20 flex-col items-center justify-center gap-1 rounded-2xl font-display text-lg font-bold shadow-card ring-4 transition-transform active:scale-95 aria-disabled:cursor-default ${
        strong ? 'text-white ring-ink' : 'text-ink ring-transparent'
      }`}
      style={{ backgroundColor: strong ? art.strong : art.soft }}
    >
      <Icon
        aria-hidden
        className="size-1/2"
        strokeWidth={2.4}
        style={strong ? undefined : { color: art.strong }}
      />
      <span>{art.name}</span>
      {order.length > 0 && (
        <span
          aria-hidden
          className="absolute right-1.5 top-1.5 rounded-full bg-white px-2 text-base text-ink"
        >
          {order.join(' · ')}
        </span>
      )}
    </button>
  );
}

interface BoardProps {
  tiles: number;
  /** Tile lit by the playback now, if any. */
  lit: number | null;
  /** Reduced motion: the whole pattern is shown statically while watching. */
  staticPattern: readonly number[] | null;
  interactive: boolean;
  onPress: (index: number) => void;
}

export function RecallBoard({ tiles, lit, staticPattern, interactive, onPress }: BoardProps) {
  return (
    <div
      role="group"
      aria-label="Pattern tiles"
      className={`grid gap-3 ${tiles > 4 ? 'grid-cols-3' : 'grid-cols-2'}`}
    >
      {TILES.slice(0, tiles).map((_, i) => (
        <RecallTile
          key={i}
          index={i}
          lit={lit === i}
          order={(staticPattern ?? []).flatMap((t, step) => (t === i ? [step + 1] : []))}
          interactive={interactive}
          onPress={onPress}
        />
      ))}
    </div>
  );
}

/** Reduced motion: the pattern as a numbered list, shown until the player is ready. */
export function PatternOrder({
  sequence,
  onReady,
}: {
  sequence: readonly number[];
  onReady: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      <ol aria-label="Pattern order" className="flex flex-wrap justify-center gap-2">
        {sequence.map((t, step) => (
          <li key={step} className="rounded-full bg-surface px-3 py-1 font-bold shadow-card">
            {step + 1}. {TILE_ART[TILES[t]!].name}
          </li>
        ))}
      </ol>
      <Button onClick={onReady}>I'm ready</Button>
    </div>
  );
}
