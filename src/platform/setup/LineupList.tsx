import { X } from 'lucide-react';
import { PlayerCard } from '@/components/PlayerCard';
import { ColourPicker } from '@/components/ColourPicker';
import type { Difficulty } from '@/core/types';
import type { Slot } from './useLineup';

interface Props {
  slots: Slot[];
  showDifficulty: boolean;
  onRemove: (id: string) => void;
  onColour: (id: string, colour: string) => void;
  onDifficulty: (id: string, d: Difficulty | undefined) => void;
}

export function LineupList({ slots, showDifficulty, onRemove, onColour, onDifficulty }: Props) {
  return (
    <ul aria-label="Players" className="flex flex-col gap-3">
      {slots.map((s) => (
        <li key={s.id}>
          <PlayerCard player={s} subtitle={s.profileId ? 'Saved profile' : 'Guest (not saved)'}>
            {showDifficulty && (
              <select
                aria-label={`Difficulty for ${s.name}`}
                value={s.difficulty ?? ''}
                onChange={(e) =>
                  onDifficulty(s.id, (e.target.value || undefined) as Difficulty | undefined)
                }
                className="min-h-touch rounded-2xl border-2 border-edge-strong bg-surface px-2 text-sm"
              >
                <option value="">Auto (by age)</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            )}
            <button
              type="button"
              aria-label={`Remove ${s.name}`}
              onClick={() => onRemove(s.id)}
              className="flex min-h-touch min-w-touch items-center justify-center rounded-2xl text-muted hover:bg-surface-soft"
            >
              <X aria-hidden />
            </button>
          </PlayerCard>
          <details className="mt-1 px-2">
            <summary className="cursor-pointer py-2 text-sm font-bold text-brand-700">
              Change colour for {s.name}
            </summary>
            <ColourPicker
              value={s.colour}
              onChange={(c) => onColour(s.id, c)}
              taken={slots.filter((o) => o.id !== s.id).map((o) => o.colour)}
            />
          </details>
        </li>
      ))}
    </ul>
  );
}
