import type { Player } from '@/core/types';
import { BoardArt } from './BoardArt';
import { SEATS, tokenPoint } from './data/board';
import type { LudoState } from './engine';
import { where } from './text';
import { shapeOf } from './shapes';
import { TokenShape } from './TokenShape';

interface Props {
  state: LudoState;
  players: Player[];
  /** Progress to draw each token at (the moving token may be mid-animation). */
  shown: Record<string, number[]>;
  /** Tokens of the player on turn that may move now (highlighted). */
  choices: number[];
  animate: boolean;
}

/** Where several tokens share a square, they shrink and spread out a little. */
const SPREAD: readonly (readonly [number, number])[] = [
  [-0.22, -0.22],
  [0.22, 0.22],
  [0.22, -0.22],
  [-0.22, 0.22],
];

/** SVG board (15 x 15 grid units) with every token drawn as its player's shape, colour and number. */
export function LudoBoard({ state, players, shown, choices, animate }: Props) {
  const seatColours = Array.from(
    { length: SEATS },
    (_, seat) => players.find((p) => state.seats[p.id] === seat)?.colour ?? null,
  );
  const current = state.order[state.turn];
  const drawn = state.order.flatMap((id) =>
    (shown[id] ?? []).map((progress, token) => ({
      id,
      token,
      progress,
      point: tokenPoint(state.seats[id]!, progress, token),
    })),
  );
  const key = (pt: { x: number; y: number }) => `${pt.x},${pt.y}`;
  const crowd = new Map<string, number>();
  return (
    <svg
      viewBox="0 0 15 15"
      role="group"
      aria-label="Ludo board"
      className="w-full rounded-2xl bg-white shadow-card ring-2 ring-slate-300"
    >
      <BoardArt seatColours={seatColours} />
      {drawn.map(({ id, token, progress, point }) => {
        const player = players.find((p) => p.id === id)!;
        const shared = drawn.filter((d) => key(d.point) === key(point)).length;
        const nth = crowd.get(key(point)) ?? 0;
        crowd.set(key(point), nth + 1);
        const [dx, dy] = shared > 1 ? SPREAD[nth % SPREAD.length]! : [0, 0];
        const scale = shared > 1 ? 0.7 : 1;
        const shape = shapeOf(state.order, id);
        return (
          <g
            key={`${id}-${token}`}
            role="img"
            aria-label={`${player.name} token ${token + 1}, ${where(progress)}`}
            data-testid={`ludo-token-${id}-${token}`}
            data-progress={progress}
            style={{
              transform: `translate(${point.x + dx}px, ${point.y + dy}px) scale(${scale})`,
              transition: animate ? 'transform 120ms linear' : 'none',
            }}
          >
            <TokenShape
              shape={shape}
              colour={player.colour}
              ring={id === current && choices.includes(token)}
            />
            <text
              y={0.17}
              fontSize={0.5}
              fontWeight={800}
              fill="#fff"
              stroke="#0f172a"
              strokeWidth={0.06}
              paintOrder="stroke"
              textAnchor="middle"
            >
              {token + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
