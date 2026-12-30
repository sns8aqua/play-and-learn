import type { Shape } from './shapes';

const R = 0.4;

/** A token outline centred on (0, 0), radius about 0.4 grid units. */
export function TokenShape({
  shape,
  colour,
  ring,
}: {
  shape: Shape;
  colour: string;
  ring?: boolean;
}) {
  const common = { fill: colour, stroke: '#0f172a', strokeWidth: 0.07 };
  const body =
    shape === 'circle' ? (
      <circle r={R} {...common} />
    ) : shape === 'square' ? (
      <rect x={-R * 0.9} y={-R * 0.9} width={R * 1.8} height={R * 1.8} rx={0.08} {...common} />
    ) : shape === 'triangle' ? (
      <polygon points={`0,${-R * 1.1} ${R},${R * 0.75} ${-R},${R * 0.75}`} {...common} />
    ) : (
      <polygon points={`0,${-R * 1.15} ${R * 1.05},0 0,${R * 1.15} ${-R * 1.05},0`} {...common} />
    );
  return (
    <>
      {ring && (
        <circle
          r={R + 0.14}
          fill="none"
          stroke="#0f172a"
          strokeWidth={0.07}
          strokeDasharray="0.12 0.08"
        />
      )}
      {body}
    </>
  );
}

/** Small standalone icon of a player's token shape, for legends and buttons. */
export function ShapeIcon({ shape, colour }: { shape: Shape; colour: string }) {
  return (
    <svg viewBox="-0.6 -0.6 1.2 1.2" className="size-6 shrink-0" aria-hidden>
      <TokenShape shape={shape} colour={colour} />
    </svg>
  );
}
