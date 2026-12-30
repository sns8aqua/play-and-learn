import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { coord } from './engine';

export interface GridCell {
  label: string;
  /** Tailwind classes for the cell face. */
  tone: string;
  icon?: ReactNode;
  /** Cells that can be pressed (aim, place). */
  enabled: boolean;
  selected?: boolean;
}

interface Props {
  title: string;
  size: number;
  cells: GridCell[];
  /** Omit for a look-only grid (no buttons, nothing to press). */
  onPick?: (row: number, col: number) => void;
}

const LETTERS = (size: number) => Array.from({ length: size }, (_, c) => coord(0, c).slice(0, 1));

/**
 * A square board with A-J / 1-10 labels. Interactive grids use one tab stop and arrow keys
 * (roving focus), so a 10 x 10 board is quick to cross with the keyboard.
 */
export function Grid({ title, size, cells, onPick }: Props) {
  const [focus, setFocus] = useState(0);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -size,
      ArrowDown: size,
    };
    const step = moves[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const col = focus % size;
    if ((step === -1 && col === 0) || (step === 1 && col === size - 1)) return;
    const to = focus + step;
    if (to < 0 || to >= size * size) return;
    setFocus(to);
    e.currentTarget.querySelector<HTMLElement>(`[data-index="${to}"]`)?.focus();
  };
  const cols = { gridTemplateColumns: `1.25rem repeat(${size}, minmax(0, 1fr))` };
  return (
    <section aria-label={title} className="flex w-full flex-col gap-1">
      <h3 className="text-lg font-bold">{title}</h3>
      <div
        className="grid gap-0.5 text-center text-xs font-bold text-slate-600"
        style={cols}
        aria-hidden
      >
        <span />
        {LETTERS(size).map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
      <div
        role="grid"
        aria-label={`${title}, ${size} by ${size}`}
        onKeyDown={onPick ? onKey : undefined}
        className="grid gap-0.5"
        style={cols}
      >
        {Array.from({ length: size }, (_, row) => (
          <div role="row" key={row} className="contents">
            <span aria-hidden className="self-center text-xs font-bold text-slate-600">
              {row + 1}
            </span>
            {Array.from({ length: size }, (_, col) => {
              const i = row * size + col;
              const cell = cells[i]!;
              const face = `flex aspect-square items-center justify-center rounded-md ring-1 ring-slate-300 ${cell.tone} ${
                cell.selected ? 'outline-4 outline-offset-1 outline-slate-900' : ''
              }`;
              return (
                <div role="gridcell" key={col} className="min-w-0">
                  {onPick ? (
                    <button
                      type="button"
                      data-index={i}
                      tabIndex={i === focus ? 0 : -1}
                      aria-label={cell.label}
                      aria-disabled={!cell.enabled || undefined}
                      aria-pressed={cell.selected ?? undefined}
                      onFocus={() => setFocus(i)}
                      onClick={() => cell.enabled && onPick(row, col)}
                      className={`${face} w-full`}
                    >
                      {cell.icon}
                    </button>
                  ) : (
                    <span role="img" aria-label={cell.label} className={face}>
                      {cell.icon}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
