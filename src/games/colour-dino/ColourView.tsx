import type { KeyboardEvent, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/Button';
import type { GameViewProps } from '@/core/types';
import {
  PALETTE,
  REGIONS,
  paintedCount,
  type ColourAction,
  type ColourState,
  type RegionId,
} from './engine';

const INK = '#334155';
const hexOf = (id: string | undefined) => PALETTE.find((p) => p.id === id)?.hex ?? '#ffffff';

/** One tappable, keyboard-reachable part of the picture. */
function Part({
  id,
  fill,
  label,
  onPaint,
  children,
}: {
  id: RegionId;
  fill: string;
  label: string;
  onPaint: (id: RegionId) => void;
  children: ReactNode;
}) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={() => onPaint(id)}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPaint(id);
        }
      }}
      fill={fill}
      stroke={INK}
      strokeWidth={4}
      strokeLinejoin="round"
      className="cursor-pointer outline-offset-2"
    >
      {children}
    </g>
  );
}

export function ColourView({ state, dispatch }: GameViewProps<ColourState, ColourAction>) {
  const fill = (r: RegionId) => hexOf(state.painted[r]);
  const paint = (region: RegionId) => dispatch(state.playerId, { type: 'paint', region });
  const label = (r: RegionId) =>
    `${REGIONS.find((x) => x.id === r)!.name}${state.painted[r] ? `, painted ${state.painted[r]}` : ', not painted'}`;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <p
        role="status"
        className="rounded-card bg-surface p-3 text-center text-xl font-bold shadow-card"
      >
        Pick a colour, then tap a part to paint it!
      </p>
      <svg
        viewBox="0 0 300 300"
        role="group"
        aria-label="Dinosaur picture to colour"
        className="mx-auto aspect-square w-[min(100%,56dvh)] touch-manipulation rounded-card shadow-card"
      >
        <Part id="sky" fill={fill('sky')} label={label('sky')} onPaint={paint}>
          <rect x="0" y="0" width="300" height="300" rx="16" />
        </Part>
        <Part id="sun" fill={fill('sun')} label={label('sun')} onPaint={paint}>
          <circle cx="248" cy="52" r="30" />
        </Part>
        <Part id="ground" fill={fill('ground')} label={label('ground')} onPaint={paint}>
          <path d="M0 232 Q150 196 300 232 L300 284 Q300 300 284 300 L16 300 Q0 300 0 284 Z" />
        </Part>
        <Part id="tree" fill={fill('tree')} label={label('tree')} onPaint={paint}>
          <rect x="36" y="150" width="14" height="80" />
          <circle cx="43" cy="122" r="40" />
        </Part>
        <Part id="spikes" fill={fill('spikes')} label={label('spikes')} onPaint={paint}>
          <path d="M112 150 L124 120 L138 148 L152 116 L166 148 L180 120 L190 152 Z" />
        </Part>
        <Part id="body" fill={fill('body')} label={label('body')} onPaint={paint}>
          <ellipse cx="150" cy="190" rx="72" ry="46" />
          <circle cx="226" cy="146" r="30" />
          <path d="M82 188 L22 232 L86 218 Z" />
          <rect x="108" y="212" width="22" height="34" rx="8" />
          <rect x="170" y="212" width="22" height="34" rx="8" />
        </Part>
        <Part id="belly" fill={fill('belly')} label={label('belly')} onPaint={paint}>
          <ellipse cx="150" cy="206" rx="44" ry="24" />
        </Part>
        <Part id="egg" fill={fill('egg')} label={label('egg')} onPaint={paint}>
          <ellipse cx="264" cy="262" rx="20" ry="26" />
        </Part>
        {/* Decoration (not tappable) */}
        <circle cx="236" cy="138" r="5" fill={INK} pointerEvents="none" />
        <path
          d="M232 160 Q244 168 254 158"
          fill="none"
          stroke={INK}
          strokeWidth={3}
          strokeLinecap="round"
          pointerEvents="none"
        />
      </svg>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Colours">
        {PALETTE.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={state.selected === c.id}
            aria-label={c.name}
            onClick={() => dispatch(state.playerId, { type: 'pick', colour: c.id })}
            className={`mx-auto flex size-16 items-center justify-center rounded-full ring-4 active:scale-95 ${
              state.selected === c.id ? 'ring-slate-800' : 'ring-white'
            }`}
            style={{ background: c.hex }}
          >
            {state.selected === c.id && (
              <Check size={30} aria-hidden className="text-white drop-shadow" />
            )}
          </button>
        ))}
      </div>
      <Button
        disabled={paintedCount(state) === 0}
        onClick={() => dispatch(state.playerId, { type: 'done' })}
      >
        <Check aria-hidden /> Done
      </Button>
    </div>
  );
}
