import { Check } from 'lucide-react';
import { PLAYER_COLOURS } from '@/core/players';

interface Props {
  value: string;
  onChange: (colour: string) => void;
  /** Colours used by other players; shown but disabled. */
  taken?: readonly string[];
}

export function ColourPicker({ value, onChange, taken = [] }: Props) {
  return (
    <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-2">
      {PLAYER_COLOURS.map((c) => {
        const used = taken.includes(c.id) && c.id !== value;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value === c.id}
            aria-label={used ? `${c.label} (already used)` : c.label}
            disabled={used}
            onClick={() => onChange(c.id)}
            style={{ backgroundColor: c.id }}
            className={`flex size-11 items-center justify-center rounded-full text-white disabled:opacity-25 ${
              value === c.id ? 'ring-4 ring-indigo-950 ring-offset-2' : ''
            }`}
          >
            {value === c.id && <Check size={20} aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
