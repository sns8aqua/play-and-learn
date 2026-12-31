import { useState } from 'react';
import { Scissors } from 'lucide-react';
import { useAutoPause } from '@/components/arcade/useAutoPause';
import { useFrameLoop } from '@/components/arcade/useFrameLoop';
import type { GameViewProps } from '@/core/types';
import { FALL_MS, LEVELS, MOUTH_HALF, dinoX, type CandyAction, type CandyState } from './engine';

/** Field units -> CSS length (the field is a size container, so 100cqw is its width). */
const u = (v: number) => `${v * 100}cqw`;
const HANG_Y = 0.3;
/** The candy falls from HANG_Y to the dino's mouth line. */
const MOUTH_Y = 1.0;
/** Gravity feels like ease-in: distance grows with the square of time. */
const fallY = (since: number) => HANG_Y + (MOUTH_Y - HANG_Y) * Math.min(since / FALL_MS, 1) ** 2;

interface Falling {
  /** Level clock when the rope was cut. */
  at: number;
  /** Whether the dino will be there (the engine decides the same way). */
  hit: boolean;
}

function Level({ state, dispatch, paused }: GameViewProps<CandyState, CandyAction>) {
  const autoPaused = useAutoPause();
  const [t, setT] = useState(0);
  const [falls, setFalls] = useState<Record<number, Falling | undefined>>({});
  const cfg = LEVELS[Math.min(state.level, LEVELS.length - 1)]!;

  useFrameLoop(!paused && !autoPaused && !state.finished, (dt) => {
    setT((x) => x + dt);
    // A candy that has landed and missed hangs again; a fed one stays gone (the engine knows).
    setFalls((f) => {
      let changed = false;
      const next = { ...f };
      for (const [k, v] of Object.entries(f)) {
        if (v && t - v.at >= FALL_MS + 250) {
          delete next[Number(k)];
          changed = true;
        }
      }
      return changed ? next : f;
    });
  });

  function cut(i: number) {
    if (state.eaten[i] || falls[i]) return;
    const lands = dinoX(state.level, t + FALL_MS);
    const hit = Math.abs(cfg.candies[i]! - lands) <= MOUTH_HALF;
    setFalls((f) => ({ ...f, [i]: { at: t, hit } }));
    dispatch(state.playerId, { type: 'cut', candy: i, t });
  }

  const dx = dinoX(state.level, t);
  const message =
    state.last?.kind === 'miss'
      ? 'Oops! Try again!'
      : state.last?.kind === 'fed' || state.last?.kind === 'level'
        ? 'Yum! 😋'
        : 'Cut the rope to feed the dino!';

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <p
        role="status"
        className="rounded-card bg-surface p-3 text-center text-xl font-bold shadow-card"
      >
        {message}
      </p>
      <p className="text-center text-sm font-bold text-muted">
        Level {Math.min(state.level + 1, LEVELS.length)} of {LEVELS.length}
      </p>
      <div
        data-testid="candy-field"
        className="relative mx-auto aspect-[3/4] w-[min(100%,60dvh)] touch-manipulation select-none overflow-hidden rounded-card bg-gradient-to-b from-sky-200 to-lime-100 shadow-card [container-type:size]"
      >
        {cfg.candies.map((cx, i) => {
          if (state.eaten[i] && !falls[i]) return null;
          const fall = falls[i];
          const since = fall ? t - fall.at : 0;
          const y = fall ? fallY(since) : HANG_Y;
          return (
            <div key={i}>
              {!fall && (
                <>
                  <span
                    aria-hidden
                    className="absolute top-0 w-1 -translate-x-1/2 bg-amber-800"
                    style={{ left: u(cx), height: u(y) }}
                  />
                  <button
                    type="button"
                    aria-label={cfg.candies.length > 1 ? `Cut rope ${i + 1}` : 'Cut the rope'}
                    onClick={() => cut(i)}
                    className="absolute top-0 flex -translate-x-1/2 items-center justify-center rounded-2xl border-0 bg-transparent p-0 text-amber-900"
                    style={{ left: u(cx), width: u(0.24), height: u(y - 0.05) }}
                  >
                    <Scissors size={30} aria-hidden className="rounded-full bg-white/80 p-1" />
                  </button>
                </>
              )}
              <span
                aria-hidden
                className="absolute top-0 left-0 text-[clamp(2rem,12cqw,3.5rem)] leading-none"
                style={{ transform: `translate(calc(${u(cx)} - 50%), calc(${u(y)} - 50%))` }}
              >
                🍬
              </span>
            </div>
          );
        })}
        <span
          aria-hidden
          className="absolute top-0 left-0 text-[clamp(3.5rem,24cqw,6.5rem)] leading-none"
          style={{ transform: `translate(calc(${u(dx)} - 50%), ${u(MOUTH_Y)})` }}
        >
          🦖
        </span>
      </div>
    </div>
  );
}

/** Remounted per level so the level clock and falling candies start fresh. */
export function CandyView(props: GameViewProps<CandyState, CandyAction>) {
  return <Level key={props.state.level} {...props} />;
}
