import type { Player } from '@/core/types';
import { BoardArt } from './BoardArt';
import { BOARD_SIZE, squareCentre } from './data/board';

const OFFSETS = [
  [-2.3, -1.2],
  [2.3, -1.2],
  [-2.3, 3],
  [2.3, 3],
];

interface Props {
  players: Player[];
  /** Square each player is drawn on (0 = not started). */
  squares: Record<string, number>;
  /** Id of the token that is mid-move. */
  movingId: string | null;
  animate: boolean;
}

const SQUARES = Array.from({ length: BOARD_SIZE }, (_, i) => i + 1);

/** SVG board: numbered squares, then ladders and snakes, then one token per player. */
export function Board({ players, squares, movingId, animate }: Props) {
  const share = (id: string) => {
    const same = players.filter((p) => squares[p.id] === squares[id]);
    return { count: same.length, index: same.findIndex((p) => p.id === id) };
  };
  return (
    <svg
      viewBox="0 0 100 106"
      role="group"
      aria-label="Game board"
      className="w-full rounded-2xl bg-white shadow-card ring-2 ring-slate-300"
    >
      {SQUARES.map((sq) => {
        const c = squareCentre(sq);
        const goal = sq === BOARD_SIZE;
        return (
          <g key={sq}>
            <rect
              x={c.x - 5}
              y={c.y - 5}
              width={10}
              height={10}
              fill={
                goal
                  ? '#fde68a'
                  : (Math.floor((sq - 1) / 10) + sq) % 2 === 0
                    ? '#e0f2fe'
                    : '#f0fdf4'
              }
              stroke="#cbd5e1"
              strokeWidth={0.25}
            />
            <text x={c.x - 4.2} y={c.y - 2.7} fontSize={2.9} fontWeight={700} fill="#334155">
              {sq}
            </text>
            {goal && (
              <text
                x={c.x}
                y={c.y + 3.2}
                fontSize={2.6}
                fontWeight={700}
                fill="#92400e"
                textAnchor="middle"
              >
                FINISH
              </text>
            )}
          </g>
        );
      })}
      <rect
        x={0}
        y={100}
        width={100}
        height={6}
        fill="#f1f5f9"
        stroke="#cbd5e1"
        strokeWidth={0.25}
      />
      <text x={30} y={104} fontSize={2.8} fontWeight={700} fill="#334155">
        START: roll the dice to enter the board
      </text>
      <BoardArt />
      {players.map((p) => {
        const { x, y } = squareCentre(squares[p.id] ?? 0);
        const { count, index } = share(p.id);
        const start = (squares[p.id] ?? 0) < 1;
        const [ox, oy] = start
          ? [players.indexOf(p) * 6.5, 0]
          : count > 1
            ? OFFSETS[index % OFFSETS.length]!
            : [0, 1.2];
        return (
          <g
            key={p.id}
            data-testid={`token-${p.id}`}
            data-square={squares[p.id] ?? 0}
            style={{
              transform: `translate(${x + ox!}px, ${y + oy!}px)`,
              transition: animate ? 'transform 100ms linear' : 'none',
            }}
          >
            <circle r={2.7} fill={p.colour} stroke="#0f172a" strokeWidth={0.6} />
            {movingId === p.id && <circle r={3.6} fill="none" stroke="#0f172a" strokeWidth={0.4} />}
            <text
              y={1.1}
              fontSize={3.2}
              fontWeight={800}
              fill="#fff"
              stroke="#0f172a"
              strokeWidth={0.25}
              textAnchor="middle"
            >
              {p.name.charAt(0).toUpperCase()}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
