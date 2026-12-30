import type { Difficulty, DifficultyMode } from '@/core/types';

interface Props {
  mode: DifficultyMode;
  shared: Difficulty;
  onMode: (mode: DifficultyMode) => void;
  onShared: (d: Difficulty) => void;
}

const RADIO = 'h-6 w-6 shrink-0 accent-brand-600';

/** Quiz difficulty: per player (age group) or one shared level. */
export function DifficultyFieldset({ mode, shared, onMode, onShared }: Props) {
  return (
    <fieldset className="flex flex-col gap-2 rounded-card bg-surface p-4 shadow-card">
      <legend className="px-1 text-lg font-bold">Difficulty</legend>
      <label className="flex min-h-touch items-center gap-3">
        <input
          type="radio"
          className={RADIO}
          name="mode"
          checked={mode === 'individual'}
          onChange={() => onMode('individual')}
        />
        Each player gets questions for their age
      </label>
      <label className="flex min-h-touch items-center gap-3">
        <input
          type="radio"
          className={RADIO}
          name="mode"
          checked={mode === 'shared'}
          onChange={() => onMode('shared')}
        />
        Same difficulty for everyone
      </label>
      {mode === 'shared' && (
        <select
          aria-label="Shared difficulty"
          value={shared}
          onChange={(e) => onShared(e.target.value as Difficulty)}
          className="min-h-touch rounded-2xl border-2 border-edge-strong bg-surface px-4"
        >
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      )}
    </fieldset>
  );
}
