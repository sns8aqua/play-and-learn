import { LADDERS, SNAKES, squareCentre } from './data/board';

function Ladder({ from, to }: { from: number; to: number }) {
  const a = squareCentre(from);
  const b = squareCentre(to);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const nx = -uy * 1.3;
  const ny = ux * 1.3;
  const rungs = Math.max(2, Math.floor(len / 4.5));
  return (
    <g stroke="#92400e" strokeLinecap="round" data-testid={`ladder-${from}`}>
      <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} strokeWidth={0.9} />
      <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} strokeWidth={0.9} />
      {Array.from({ length: rungs }, (_, i) => {
        const t = (i + 0.5) / rungs;
        const cx = a.x + (b.x - a.x) * t;
        const cy = a.y + (b.y - a.y) * t;
        return (
          <line key={i} x1={cx + nx} y1={cy + ny} x2={cx - nx} y2={cy - ny} strokeWidth={0.7} />
        );
      })}
    </g>
  );
}

function Snake({ from, to, tone }: { from: number; to: number; tone: string }) {
  const head = squareCentre(from);
  const tail = squareCentre(to);
  const dx = tail.x - head.x;
  const dy = tail.y - head.y;
  const len = Math.hypot(dx, dy);
  const nx = (-dy / len) * 5;
  const ny = (dx / len) * 5;
  // An S-shaped body: two control points pushed to opposite sides of the straight line.
  const d = `M ${head.x} ${head.y} C ${head.x + dx * 0.25 + nx} ${head.y + dy * 0.25 + ny}, ${
    head.x + dx * 0.75 - nx
  } ${head.y + dy * 0.75 - ny}, ${tail.x} ${tail.y}`;
  return (
    <g data-testid={`snake-${from}`}>
      <path d={d} fill="none" stroke="#1f2937" strokeWidth={2.6} strokeLinecap="round" />
      <path d={d} fill="none" stroke={tone} strokeWidth={1.7} strokeLinecap="round" />
      <path
        d={d}
        fill="none"
        stroke="#fff"
        strokeWidth={0.5}
        strokeDasharray="1 2.4"
        opacity={0.7}
      />
      <circle cx={head.x} cy={head.y} r={2.3} fill={tone} stroke="#1f2937" strokeWidth={0.6} />
      <circle cx={head.x - 0.8} cy={head.y - 0.5} r={0.5} fill="#fff" />
      <circle cx={head.x + 0.8} cy={head.y - 0.5} r={0.5} fill="#fff" />
      <path
        d={`M ${head.x} ${head.y + 1.6} l 0 1.4 m 0 0 l -0.6 0.7 m 0.6 -0.7 l 0.6 0.7`}
        stroke="#dc2626"
        strokeWidth={0.35}
        fill="none"
      />
    </g>
  );
}

const TONES = ['#16a34a', '#9333ea', '#ea580c', '#0891b2'];

/** Ladders and snakes, drawn over the numbered squares and under the tokens. */
export function BoardArt() {
  return (
    <g opacity={0.92}>
      {Object.entries(LADDERS).map(([from, to]) => (
        <Ladder key={from} from={Number(from)} to={to} />
      ))}
      {Object.entries(SNAKES).map(([from, to], i) => (
        <Snake key={from} from={Number(from)} to={to} tone={TONES[i % TONES.length]!} />
      ))}
    </g>
  );
}
