import type { ReactNode } from 'react';
import type { MapCountry } from './data/countries';
import { hitRadius, needsHitRing } from './hitArea';

const LABEL_PX = 18;

/** Stripes so right/wrong never relies on colour alone. */
export function Pattern({ id, angle, upp }: { id: string; angle: number; upp: number }) {
  const size = 8 * upp;
  const ok = angle > 0;
  return (
    <pattern
      id={id}
      width={size}
      height={size}
      patternUnits="userSpaceOnUse"
      patternTransform={`rotate(${angle})`}
    >
      <rect width={size} height={size} className={ok ? 'fill-green-600' : 'fill-amber-400'} />
      <rect width={size / 2.5} height={size} className={ok ? 'fill-green-900' : 'fill-amber-800'} />
    </pattern>
  );
}

export function Marked(props: {
  country: MapCountry;
  upp: number;
  fill: string;
  kind: 'target' | 'pick';
  children: ReactNode;
}) {
  const { country, upp, fill, kind } = props;
  const [lx, ly] = country.shape.label;
  const tiny = needsHitRing(country, upp);
  const ring = tiny ? Math.max(hitRadius(country, upp), 10 * upp) : 0;
  const dy =
    kind === 'pick' ? ring + LABEL_PX * 1.4 * upp : -ring - (tiny ? 0.5 : 0) * LABEL_PX * upp;
  return (
    <g data-marked={kind} className="pointer-events-none">
      <path
        d={country.shape.d}
        fill={fill}
        className="stroke-slate-900"
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
      />
      {tiny && (
        <circle
          cx={lx}
          cy={ly}
          r={ring}
          fill="none"
          className="stroke-slate-900"
          strokeWidth={3}
          vectorEffect="non-scaling-stroke"
        />
      )}
      <text
        x={lx}
        y={ly + dy}
        textAnchor="middle"
        fontSize={LABEL_PX * upp}
        className="fill-slate-900 stroke-white font-bold"
        strokeWidth={3 * upp}
        paintOrder="stroke"
      >
        {props.children}
      </text>
    </g>
  );
}
