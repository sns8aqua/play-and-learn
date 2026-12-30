import { HelpCircle } from 'lucide-react';
import { ART } from './art';
import type { SymbolId } from './data/cards';

interface Props {
  index: number;
  symbol: string;
  faceUp: boolean;
  /** Colour of the player who matched this card, if any. */
  matchedColour: string | null;
  matchedBy: string | null;
  disabled: boolean;
  onFlip: () => void;
}

export function MemCard({
  index,
  symbol,
  faceUp,
  matchedColour,
  matchedBy,
  disabled,
  onFlip,
}: Props) {
  const art = ART[symbol as SymbolId];
  const Icon = art.icon;
  const label = matchedBy
    ? `Card ${index + 1}: ${art.name}, matched by ${matchedBy}`
    : faceUp
      ? `Card ${index + 1}: ${art.name}`
      : `Card ${index + 1}, face down`;
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onFlip}
      className={`flex aspect-square min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl p-1 shadow-card ring-2 pal-lift disabled:cursor-default ${
        faceUp || matchedBy ? 'bg-white' : 'bg-brand-600 ring-brand-700'
      } ${matchedBy ? 'ring-4' : faceUp ? 'ring-slate-400' : ''}`}
      style={
        matchedColour
          ? { borderColor: matchedColour, boxShadow: `0 0 0 3px ${matchedColour}` }
          : undefined
      }
    >
      {faceUp || matchedBy ? (
        <span className="pal-flip-in flex size-full flex-col items-center justify-center gap-0.5">
          <Icon aria-hidden className="size-3/5" style={{ color: art.colour }} strokeWidth={2.2} />
          <span className="text-[10px] font-bold leading-none text-slate-700 sm:text-sm">
            {art.name}
          </span>
        </span>
      ) : (
        <HelpCircle aria-hidden className="size-3/5 text-white/80" />
      )}
    </button>
  );
}
