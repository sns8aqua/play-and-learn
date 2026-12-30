import { useState } from 'react';
import { Dice, ROLL_MS } from '@/components/Dice';
import type { GameViewProps } from '@/core/types';
import { useReduceMotion } from '@/platform/motion/useMotion';
import { selectChoices, type LudoAction, type LudoState } from './engine';
import { LudoBoard } from './LudoBoard';
import { choiceLabel, statusLine } from './text';
import { shapeOf } from './shapes';
import { ShapeIcon } from './TokenShape';
import { useStepAnimation } from './useStepAnimation';

/** Board, die, announcements and the token choice. Every rule lives in the engine. */
export function LudoView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<LudoState, LudoAction>) {
  const reduce = useReduceMotion();
  const [rolling, setRolling] = useState(false);
  const current = players.find((p) => p.id === currentPlayerId);
  const mover = current && !current.bot ? current : undefined;
  const moving = state.moving;
  const shownProgress = useStepAnimation(
    moving,
    reduce,
    () => {
      if (current) dispatch(current.id, { type: 'settle' });
    },
    reduce ? 0 : ROLL_MS,
  );

  // Draw the moving token where the animation is; captured tokens go home when it arrives.
  const shown: Record<string, number[]> = { ...state.tokens };
  if (moving && shownProgress !== null) {
    shown[moving.playerId] = shown[moving.playerId]!.map((p, i) =>
      i === moving.token ? shownProgress : p,
    );
    if (shownProgress !== moving.to)
      for (const c of moving.captured)
        shown[c.playerId] = shown[c.playerId]!.map((p, i) => (i === c.token ? c.from : p));
  }
  const choices = selectChoices(state);
  const roll = state.rolled ?? state.last?.roll ?? null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 short:max-w-none short:flex-row short:items-start">
      <div className="w-full short:w-[min(60%,calc(100dvh-4rem))] short:shrink-0">
        <LudoBoard
          state={state}
          players={players}
          shown={shown}
          choices={rolling ? [] : choices}
          animate={!reduce}
        />
      </div>
      <div className="flex flex-col gap-4 short:min-w-0 short:flex-1">
        <ul aria-label="Tokens" className="flex flex-wrap gap-x-5 gap-y-2">
          {state.order.map((id) => {
            const p = players.find((x) => x.id === id)!;
            const shape = shapeOf(state.order, id);
            return (
              <li key={id} className="flex items-center gap-2 font-bold">
                <ShapeIcon shape={shape} colour={p.colour} />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {p.name} ({shape})
                </span>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center gap-4">
          <Dice
            value={roll}
            disabled={!mover || moving !== null || state.rolled !== null}
            label={mover ? `Roll dice (${mover.name})` : 'Roll dice'}
            onRollingChange={setRolling}
            onRoll={() => mover && dispatch(mover.id, { type: 'roll' })}
          />
          <p aria-live="polite" className="min-h-12 flex-1 basis-48 font-bold text-slate-700">
            {statusLine(state, players, rolling)}
          </p>
        </div>
        {mover && state.rolled !== null && !rolling && choices.length > 0 && (
          <div role="group" aria-label="Choose a token" className="flex flex-col gap-2">
            {choices.map((t) => {
              const from = state.tokens[mover.id]![t]!;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => dispatch(mover.id, { type: 'move', token: t })}
                  className="flex min-h-touch items-center gap-3 rounded-2xl bg-surface px-4 text-left font-bold text-brand-700 shadow-card ring-2 ring-brand-500 pal-lift hover:bg-brand-50"
                >
                  <ShapeIcon shape={shapeOf(state.order, mover.id)} colour={mover.colour} />
                  Token {t + 1}: {choiceLabel(from, state.rolled!)}
                </button>
              );
            })}
          </div>
        )}
        <p className="text-sm text-slate-600">
          A 6 brings a token out and rolls again (three sixes in a row end the turn). Landing on
          another player sends their token back, except on stars and start squares. Reach home with
          an exact roll.
        </p>
      </div>
    </div>
  );
}
