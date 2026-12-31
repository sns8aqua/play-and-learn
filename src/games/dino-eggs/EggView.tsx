import type { GameViewProps } from '@/core/types';
import { EGGS, TAPS_TO_HATCH, type Egg, type EggAction, type EggState } from './engine';

function EggArt({ egg }: { egg: Egg }) {
  if (egg.hatched) {
    return (
      <span aria-hidden className="text-[clamp(3.5rem,22vw,6rem)] leading-none">
        {egg.species}
      </span>
    );
  }
  return (
    <svg viewBox="0 0 100 130" aria-hidden className="w-3/5">
      <ellipse cx="50" cy="68" rx="40" ry="55" fill="#fde68a" stroke="#92400e" strokeWidth="5" />
      <circle cx="34" cy="48" r="6" fill="#fbbf24" />
      <circle cx="62" cy="84" r="8" fill="#fbbf24" />
      {egg.taps >= 1 && (
        <path
          d="M30 70 L42 62 L50 74 L60 60"
          fill="none"
          stroke="#92400e"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {egg.taps >= 2 && (
        <path
          d="M60 60 L70 70 L78 58 M42 62 L36 80"
          fill="none"
          stroke="#92400e"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

/** Each egg button is keyed by its taps, so it remounts on every tap and the wobble plays again. */
export function EggView({ state, dispatch }: GameViewProps<EggState, EggAction>) {
  const message =
    state.last?.kind === 'hatch'
      ? 'It hatched! 🎉'
      : state.last?.kind === 'tap'
        ? 'Crack! Keep tapping!'
        : 'Tap an egg to crack it!';
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <p
        role="status"
        className="rounded-card bg-surface p-3 text-center text-xl font-bold shadow-card"
      >
        {message}
      </p>
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Dino eggs">
        {state.eggs.map((egg, i) => (
          <button
            key={`${i}-${egg.taps}`}
            type="button"
            aria-label={
              egg.hatched
                ? `Baby dino ${i + 1}`
                : `Egg ${i + 1}, ${egg.taps} of ${TAPS_TO_HATCH} taps`
            }
            disabled={egg.hatched}
            onClick={() => dispatch(state.playerId, { type: 'tap', egg: i })}
            className={`flex aspect-square items-center justify-center rounded-card bg-lime-100 shadow-card active:scale-95 disabled:opacity-100 ${egg.taps > 0 && !egg.hatched ? 'pal-wobble' : ''}`}
          >
            <EggArt egg={egg} />
          </button>
        ))}
      </div>
      <p className="text-center text-sm font-bold text-muted">
        {state.eggs.filter((e) => e.hatched).length} of {EGGS} hatched
      </p>
    </div>
  );
}
