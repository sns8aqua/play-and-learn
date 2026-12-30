import { Bot } from 'lucide-react';
import type { Difficulty } from '@/core/types';

interface Props {
  on: boolean;
  level: Difficulty;
  onToggle: (on: boolean) => void;
  onLevel: (level: Difficulty) => void;
}

/** "Play against the computer": shown only for games that declare `supportsBot`. */
export function BotOption({ on, level, onToggle, onLevel }: Props) {
  return (
    <fieldset className="flex flex-col gap-2 rounded-card bg-surface p-4 shadow-card">
      <legend className="flex items-center gap-2 px-1 text-lg font-bold">
        <Bot size={22} aria-hidden /> Computer
      </legend>
      <label className="flex min-h-touch items-center gap-3">
        <input
          type="checkbox"
          className="h-6 w-6 shrink-0 accent-brand-600"
          checked={on}
          onChange={(e) => onToggle(e.target.checked)}
        />
        Play against the computer
      </label>
      {on && (
        <select
          aria-label="Computer strength"
          value={level}
          onChange={(e) => onLevel(e.target.value as Difficulty)}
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
