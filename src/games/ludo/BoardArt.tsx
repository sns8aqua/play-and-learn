import { memo } from 'react';
import { HOME_COLUMNS, SAFE_SQUARES, SEATS, START_SQUARE, TRACK, YARD_ORIGIN } from './data/board';

const EMPTY_SEAT = '#cbd5e1';
const SIZE = 15;
const MID = SIZE / 2;

/** Centre triangles: the corners of each seat's side of the 3 x 3 centre. */
const TRIANGLES: readonly (readonly [number, number, number, number])[] = [
  [6, 6, 6, 9],
  [6, 6, 9, 6],
  [9, 6, 9, 9],
  [6, 9, 9, 9],
];

function Star({ x, y }: { x: number; y: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? 0.36 : 0.15;
    return `${(x + Math.cos(a) * r).toFixed(3)},${(y + Math.sin(a) * r).toFixed(3)}`;
  }).join(' ');
  return <polygon points={pts} fill="#f59e0b" stroke="#78350f" strokeWidth={0.04} />;
}

/** The static board: yards, track, safe squares, home columns and the centre. */
export const BoardArt = memo(function BoardArt({
  seatColours,
}: {
  seatColours: (string | null)[];
}) {
  const colour = (seat: number) => seatColours[seat] ?? EMPTY_SEAT;
  return (
    <g>
      <rect width={SIZE} height={SIZE} fill="#fff" />
      {YARD_ORIGIN.map(([r, c], seat) => (
        <g key={seat}>
          <rect x={c} y={r} width={6} height={6} fill={colour(seat)} />
          <rect x={c + 0.8} y={r + 0.8} width={4.4} height={4.4} rx={0.4} fill="#fff" />
        </g>
      ))}
      {TRACK.map(([r, c], i) => {
        const startSeat = START_SQUARE.indexOf(i);
        return (
          <g key={i}>
            <rect
              x={c}
              y={r}
              width={1}
              height={1}
              fill={startSeat >= 0 ? colour(startSeat) : '#fff'}
              stroke="#64748b"
              strokeWidth={0.04}
            />
            {SAFE_SQUARES.includes(i) && startSeat < 0 && <Star x={c + 0.5} y={r + 0.5} />}
          </g>
        );
      })}
      {HOME_COLUMNS.map((cells, seat) =>
        cells.map(([r, c]) => (
          <rect
            key={`${seat}-${r}-${c}`}
            x={c}
            y={r}
            width={1}
            height={1}
            fill={colour(seat)}
            fillOpacity={0.55}
            stroke="#64748b"
            strokeWidth={0.04}
          />
        )),
      )}
      {Array.from({ length: SEATS }, (_, seat) => {
        const [x1, y1, x2, y2] = TRIANGLES[seat]!;
        return (
          <polygon
            key={seat}
            points={`${x1},${y1} ${x2},${y2} ${MID},${MID}`}
            fill={colour(seat)}
            stroke="#334155"
            strokeWidth={0.04}
          />
        );
      })}
    </g>
  );
});
