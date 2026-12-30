import { Eraser, Undo2 } from 'lucide-react';
import { Button } from '@/components/Button';
import { COLOURS, SIZES } from './strokes';

interface Props {
  colour: string;
  size: number;
  canUndo: boolean;
  canClear: boolean;
  onColour: (value: string) => void;
  onSize: (value: number) => void;
  onUndo: () => void;
  onClear: () => void;
}

const choice = (on: boolean) =>
  `inline-flex min-h-touch items-center justify-center gap-2 rounded-2xl px-2 font-bold ring-2 ${
    on ? 'bg-brand-50 ring-4 ring-brand-600' : 'bg-surface ring-slate-300'
  }`;

/** Colour, thickness, undo and clear: every control has a visible text label. */
export function DrawingToolbar(props: Props) {
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Colour" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {COLOURS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={props.colour === c.value}
            className={choice(props.colour === c.value)}
            onClick={() => props.onColour(c.value)}
          >
            <span
              aria-hidden
              className="h-5 w-5 shrink-0 rounded-full ring-1 ring-slate-400"
              style={{ background: c.value }}
            />
            {c.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        <div role="group" aria-label="Thickness" className="col-span-3 grid grid-cols-3 gap-2">
          {SIZES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={props.size === s.value}
              className={choice(props.size === s.value)}
              onClick={() => props.onSize(s.value)}
            >
              <span
                aria-hidden
                className="shrink-0 rounded-full bg-slate-800"
                style={{ width: 6 + i * 6, height: 6 + i * 6 }}
              />
              {s.label}
            </button>
          ))}
        </div>
        <div className="col-span-3 grid grid-cols-2 gap-2 sm:col-span-2">
          <Button variant="secondary" disabled={!props.canUndo} onClick={props.onUndo}>
            <Undo2 aria-hidden /> Undo
          </Button>
          <Button variant="secondary" disabled={!props.canClear} onClick={props.onClear}>
            <Eraser aria-hidden /> Clear
          </Button>
        </div>
      </div>
    </div>
  );
}
