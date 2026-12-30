import { memo, useId, type MouseEvent } from 'react';
import type { Continent } from '@/games/content/schema';
import { MAP_COUNTRIES, type MapCountry } from './data/countries';
import { MAP_NEUTRAL } from './data/worldPaths';
import { hitRadius, needsHitRing } from './hitArea';
import { Marked, Pattern } from './MapMarks';
import { viewBoxOf, type MapView } from './mapView';

const TINY = MAP_COUNTRIES.filter((c) => c.shape.tiny);

/** All countries plus neutral areas; memoised so panning does not re-render 230 paths. */
const BaseLayer = memo(function BaseLayer({ hint }: { hint: Continent | null }) {
  return (
    <g strokeLinejoin="round">
      {MAP_NEUTRAL.map((d, i) => (
        <path
          key={i}
          d={d}
          className="fill-stone-300 stroke-white"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {MAP_COUNTRIES.map((c) => (
        <path
          key={c.id}
          d={c.shape.d}
          data-code={c.id}
          data-hint={hint === c.continent ? 'true' : undefined}
          className={`cursor-pointer stroke-white transition-none hover:fill-emerald-400 ${
            hint === c.continent ? 'fill-sky-300' : 'fill-emerald-200'
          }`}
          strokeWidth={0.6}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  );
});

interface Props {
  view: MapView;
  unitsPerPx: number;
  hint: Continent | null;
  target: MapCountry | null;
  pick: MapCountry | null;
  /** False once answered: taps do nothing. */
  open: boolean;
  onPick: (code: string) => void;
  wasDrag: () => boolean;
}

/** The SVG world map: tap a country (or the ring around a tiny one) to answer. */
export function WorldMap({ view, unitsPerPx, hint, target, pick, open, onPick, wasDrag }: Props) {
  const ids = useId().replace(/:/g, '');
  const right = target && pick?.id === target.id;
  function onClick(e: MouseEvent<SVGSVGElement>) {
    if (wasDrag() || !open) return;
    const code = (e.target as Element).closest('[data-code]')?.getAttribute('data-code');
    if (code) onPick(code);
  }
  const label = target
    ? `World map. ${target.name} is marked${pick && !right ? `, your pick ${pick.name} too` : ''}.`
    : 'World map';
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={viewBoxOf(view)}
      preserveAspectRatio="xMidYMid meet"
      className={`block h-full w-full select-none ${open ? '' : '[&_path]:pointer-events-none'}`}
      onClick={onClick}
    >
      <defs>
        <Pattern id={`${ids}-ok`} angle={45} upp={unitsPerPx} />
        <Pattern id={`${ids}-no`} angle={-45} upp={unitsPerPx} />
      </defs>
      <BaseLayer hint={hint} />
      <g>
        {TINY.filter((c) => needsHitRing(c, unitsPerPx)).map((c) => (
          <circle
            key={c.id}
            data-code={c.id}
            cx={c.shape.label[0]}
            cy={c.shape.label[1]}
            r={hitRadius(c, unitsPerPx)}
            fill="transparent"
            className={`stroke-emerald-700/60 ${open ? 'cursor-pointer' : 'pointer-events-none'}`}
            strokeWidth={1}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
      {pick && !right && (
        <Marked country={pick} upp={unitsPerPx} fill={`url(#${ids}-no)`} kind="pick">
          {`✗ ${pick.name} (your pick)`}
        </Marked>
      )}
      {target && (
        <Marked country={target} upp={unitsPerPx} fill={`url(#${ids}-ok)`} kind="target">
          {`✓ ${target.name}`}
        </Marked>
      )}
    </svg>
  );
}
