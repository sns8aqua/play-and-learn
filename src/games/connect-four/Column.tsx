import type { Player } from '@/core/types';
import { SlotDisc, type DiscMark } from './Disc';
import { ROWS, cellIndex, landingRow, type Board, type Drop } from './engine';

interface Props {
  column: number;
  board: Board;
  last: Drop | null;
  winLine: readonly number[] | null;
  byId: Map<string, Player>;
  markOf: (id: string) => DiscMark;
  disabled: boolean;
  onDrop: () => void;
}

/** One column of the board: the whole column is the drop button (a tall, easy target). */
export function Column({ column, board, last, winLine, byId, markOf, disabled, onDrop }: Props) {
  const free = landingRow(board, column) + 1;
  const filled = ROWS - free;
  const label = `Column ${column + 1}, ${filled === ROWS ? 'full' : `${filled} of ${ROWS} filled`}`;
  return (
    <button
      type="button"
      data-column={column}
      aria-label={label}
      // Full columns stay focusable (aria-disabled) so arrow keys can still move past them.
      aria-disabled={disabled || undefined}
      onClick={() => !disabled && onDrop()}
      className="flex min-w-0 flex-1 flex-col gap-1 overflow-hidden rounded-xl p-1 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white hover:not-aria-disabled:bg-white/15 aria-disabled:cursor-default"
    >
      {Array.from({ length: ROWS }, (_, row) => {
        const i = cellIndex(row, column);
        const owner = board[i];
        const player = owner ? byId.get(owner) : undefined;
        const win = winLine?.includes(i) ?? false;
        const fresh = last?.column === column && last.row === row;
        return (
          <span
            key={row}
            data-cell={i}
            data-owner={owner ?? ''}
            data-win={win || undefined}
            className={`block aspect-square w-full rounded-full bg-sky-100 shadow-inner ${
              win ? 'pal-win-cell ring-4 ring-slate-900' : ''
            }`}
          >
            {owner && player && (
              <SlotDisc
                // Re-keyed per round so a disc in a reused slot falls again.
                key={`${owner}-${fresh}`}
                mark={markOf(owner)}
                colour={player.colour}
                fallRows={fresh ? row + 1 : 0}
              />
            )}
          </span>
        );
      })}
    </button>
  );
}
