import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, Rocket } from 'lucide-react';
import { Button } from '@/components/Button';
import { useReduceMotion } from '@/platform/motion/useMotion';
import { MAX_RUN_STEPS, tenthsOf, type Mode } from './engine';
import { DodgerField } from './DodgerField';
import { useDodgerRun } from './useDodgerRun';

interface Props {
  playerName: string;
  seed: number;
  mode: Mode;
  lastTurn: boolean;
  /** Called with the run's input log once the player has seen the result. */
  onFinish: (log: unknown) => void;
}

/** One player's run: ready -> running (pausable) -> over. Remounted for every turn. */
export function DodgerRun({ playerName, seed, mode, lastTurn, onFinish }: Props) {
  const game = useDodgerRun(seed, mode);
  const { run, status, paused, input } = game;
  const fieldBox = useRef<HTMLDivElement>(null);
  const reduce = useReduceMotion();

  useEffect(() => {
    if (status !== 'running') return;
    fieldBox.current?.scrollIntoView?.({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [status, reduce]);

  const time = `${tenthsOf(run.steps).toFixed(1)} s`;
  const message =
    status === 'ready'
      ? `${playerName}, dodge the asteroids! Steer with the arrow keys (or A and D), the buttons, or drag on the field. P pauses.`
      : status === 'over'
        ? run.steps >= MAX_RUN_STEPS
          ? `Amazing, ${playerName}! You flew the full ${time}.`
          : `Bang! ${playerName} survived ${time}.`
        : paused
          ? 'Paused. Press P or Resume to carry on.'
          : '';

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3">
      <p aria-live="polite" className="min-h-7 text-center font-bold">
        {message}
      </p>
      <div className="flex items-center justify-between gap-2 font-bold">
        <span aria-hidden={status === 'running'}>Time {time}</span>
        <span>{mode === 'calm' ? 'Calm mode' : 'Normal mode'}</span>
      </div>
      <div ref={fieldBox} className="relative">
        <DodgerField
          rocks={run.rocks}
          shipX={run.shipX}
          crashed={status === 'over'}
          handlers={input.fieldHandlers}
        />
        {paused && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Button onClick={game.resume} autoFocus aria-label="Resume run">
              <Play aria-hidden /> Resume
            </Button>
          </div>
        )}
      </div>
      {status === 'ready' && (
        <Button autoFocus onClick={game.start}>
          <Rocket aria-hidden /> Start {playerName}'s run
        </Button>
      )}
      {status === 'running' && (
        <div className="grid grid-cols-3 gap-2">
          <Button
            variant="secondary"
            silent
            aria-label="Steer left"
            className="px-2!"
            {...input.holdButton('left')}
          >
            <ArrowLeft aria-hidden className="shrink-0" /> Left
          </Button>
          <Button
            variant="secondary"
            onClick={game.togglePause}
            disabled={paused}
            aria-label="Pause run"
            className="px-2!"
          >
            <Pause aria-hidden className="shrink-0" /> Pause
          </Button>
          <Button
            variant="secondary"
            silent
            aria-label="Steer right"
            className="px-2!"
            {...input.holdButton('right')}
          >
            Right <ArrowRight aria-hidden className="shrink-0" />
          </Button>
        </div>
      )}
      {status === 'over' && (
        <Button autoFocus onClick={() => onFinish(run.log)}>
          {lastTurn ? 'See results' : 'Next player'}
        </Button>
      )}
    </div>
  );
}
