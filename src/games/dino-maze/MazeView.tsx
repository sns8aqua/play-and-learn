import { useEffect } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { GameViewProps } from '@/core/types';
import { DELTA, LEVELS, goalOf, type Dir, type MazeAction, type MazeState } from './engine';

const WALL = '4px solid #475569';
const KEYS: Record<string, Dir> = { ArrowUp: 'N', ArrowRight: 'E', ArrowDown: 'S', ArrowLeft: 'W' };
const PAD: { dir: Dir; label: string; Icon: typeof ArrowUp; cls: string }[] = [
  { dir: 'N', label: 'Up', Icon: ArrowUp, cls: 'col-start-2 row-start-1' },
  { dir: 'W', label: 'Left', Icon: ArrowLeft, cls: 'col-start-1 row-start-2' },
  { dir: 'S', label: 'Down', Icon: ArrowDown, cls: 'col-start-2 row-start-2' },
  { dir: 'E', label: 'Right', Icon: ArrowRight, cls: 'col-start-3 row-start-2' },
];

export function MazeView({ state, dispatch, paused }: GameViewProps<MazeState, MazeAction>) {
  const { maze, pos } = state;
  const goal = goalOf(maze);
  const go = (dir: Dir) => dispatch(state.playerId, { type: 'move', dir });

  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      const dir = KEYS[e.key];
      if (!dir) return;
      e.preventDefault();
      dispatch(state.playerId, { type: 'move', dir });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, state.playerId, paused]);

  /** Tapping a cell next to the dino walks there; any other cell just bumps. */
  function tapCell(x: number, y: number) {
    const dir = (Object.keys(DELTA) as Dir[]).find(
      (d) => pos.x + DELTA[d].dx === x && pos.y + DELTA[d].dy === y,
    );
    if (dir) go(dir);
  }

  const message =
    state.last?.kind === 'egg'
      ? 'You found the egg! 🎉'
      : state.last?.kind === 'bump'
        ? 'Oops, a wall! Try another way.'
        : 'Help the dino find its egg.';

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <p
        role="status"
        className="rounded-card bg-surface p-3 text-center text-xl font-bold shadow-card"
      >
        {message}
      </p>
      <p className="text-center text-sm font-bold text-muted">
        Maze {Math.min(state.level + 1, LEVELS.length)} of {LEVELS.length}
      </p>
      <div
        role="group"
        aria-label="Maze"
        data-testid="maze"
        className="mx-auto grid w-[min(100%,56dvh)] touch-manipulation overflow-hidden rounded-card bg-lime-100 shadow-card"
        style={{
          gridTemplateColumns: `repeat(${maze.cols}, 1fr)`,
          border: WALL,
        }}
      >
        {maze.open.flatMap((row, y) =>
          row.map((dirs, x) => {
            const here = pos.x === x && pos.y === y;
            const isGoal = goal.x === x && goal.y === y;
            return (
              <button
                key={`${x},${y}`}
                type="button"
                tabIndex={-1}
                aria-label={here ? 'Dino' : isGoal ? 'Egg' : `Cell ${x + 1}, ${y + 1}`}
                onClick={() => tapCell(x, y)}
                className="flex aspect-square items-center justify-center text-[clamp(1.5rem,9vw,2.75rem)] leading-none"
                style={{
                  borderTop: dirs.includes('N') ? '4px solid transparent' : WALL,
                  borderRight: dirs.includes('E') ? '4px solid transparent' : WALL,
                  borderBottom: dirs.includes('S') ? '4px solid transparent' : WALL,
                  borderLeft: dirs.includes('W') ? '4px solid transparent' : WALL,
                }}
              >
                <span aria-hidden>{here ? '🦖' : isGoal ? '🥚' : ''}</span>
              </button>
            );
          }),
        )}
      </div>
      <div
        className="mx-auto grid grid-cols-3 grid-rows-2 gap-2"
        role="group"
        aria-label="Move the dino"
      >
        {PAD.map(({ dir, label, Icon, cls }) => (
          <button
            key={dir}
            type="button"
            aria-label={label}
            onClick={() => go(dir)}
            className={`${cls} flex size-16 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-card active:scale-95`}
          >
            <Icon size={36} aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}
