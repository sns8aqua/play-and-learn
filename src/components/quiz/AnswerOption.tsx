import { Check, X } from 'lucide-react';

export type OptionState = 'idle' | 'correct' | 'wrong' | 'dimmed';

const STYLES: Record<OptionState, string> = {
  idle: 'bg-white ring-2 ring-slate-300 hover:ring-brand-500 hover:bg-brand-50',
  correct: 'bg-green-100 ring-4 ring-green-600',
  wrong: 'bg-red-100 ring-4 ring-red-600',
  dimmed: 'bg-white ring-2 ring-slate-200 opacity-60',
};

interface Props {
  letter: string;
  label: string;
  state: OptionState;
  disabled: boolean;
  onSelect: () => void;
}

/** Large-target answer button: letter badge + text, plus an icon once revealed (never colour alone). */
export function AnswerOption({ letter, label, state, disabled, onSelect }: Props) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 py-1.5 text-left font-display text-lg font-bold sm:min-h-16 sm:px-4 sm:py-3 sm:text-xl shadow-card pal-lift transition-colors disabled:cursor-default ${STYLES[state]}`}
    >
      <span
        aria-hidden
        className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white sm:size-10"
      >
        {letter}
      </span>
      <span className="flex-1">{label}</span>
      {state === 'correct' && (
        <>
          <Check aria-hidden className="text-green-700" />
          <span className="sr-only">Correct answer</span>
        </>
      )}
      {state === 'wrong' && (
        <>
          <X aria-hidden className="text-red-700" />
          <span className="sr-only">Your answer, incorrect</span>
        </>
      )}
    </button>
  );
}
