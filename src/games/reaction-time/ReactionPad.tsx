import { useEffect, useRef } from 'react';
import { Hand, Hourglass, Play, Zap, type LucideIcon } from 'lucide-react';
import { useTapHandlers } from '@/components/arcade/useTapHandlers';
import { toneFor, type Phase, type Tone } from './engine';

/**
 * The tap pad. The signal is a calm tone change (pale amber to pale green, never a full-screen
 * flash) together with a new icon, a new word and a thicker solid border, so it never depends on
 * colour alone. Colour changes are capped by the engine's wait and hold times (tested).
 */
const TONES: Record<Tone, string> = {
  idle: 'bg-slate-100 border-slate-400 border-solid border-4',
  wait: 'bg-amber-100 border-amber-600 border-dashed border-4',
  go: 'bg-emerald-200 border-emerald-800 border-solid border-8',
};

interface Props {
  phase: Phase;
  holding: boolean;
  tryNumber: number;
  onTap: (timeStamp: number) => void;
}

function content(phase: Phase, holding: boolean, tryNumber: number): [LucideIcon, string, string] {
  if (phase === 'signal') return [Zap, 'GO!', 'Tap now!'];
  if (phase === 'waiting') return [Hand, 'Wait…', 'Tap when it says GO'];
  if (holding) return [Hourglass, 'Get ready…', 'Next try in a moment'];
  return [Play, `Start try ${tryNumber}`, 'Tap here or press Space'];
}

export function ReactionPad({ phase, holding, tryNumber, onTap }: Props) {
  const handlers = useTapHandlers(onTap);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Centre the pad: on a phone the session header would otherwise leave it under the fold.
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView?.({ block: 'center' });
  }, []);
  const [Icon, title, hint] = content(phase, holding, tryNumber);
  return (
    <button
      ref={ref}
      type="button"
      data-tone={toneFor(phase)}
      aria-disabled={phase === 'ready' && holding}
      {...handlers}
      className={`mx-auto flex min-h-56 w-full max-w-md touch-manipulation select-none flex-col items-center justify-center gap-2 rounded-card p-6 text-ink shadow-card transition-colors duration-150 motion-reduce:transition-none ${TONES[toneFor(phase)]}`}
    >
      <Icon aria-hidden size={56} strokeWidth={2.5} />
      <span className="font-display text-5xl font-bold">{title}</span>
      <span className="text-lg font-bold">{hint}</span>
    </button>
  );
}
