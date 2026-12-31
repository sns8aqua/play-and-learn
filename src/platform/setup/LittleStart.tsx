import { ArrowLeft, Play } from 'lucide-react';
import { Button } from '@/components/Button';
import { CATEGORY_META } from '@/components/categories';
import { GameIcon } from '@/components/GameIcon';
import type { GameDefinition, GameSettings, Player } from '@/core/types';
import { useSettingsStore } from '@/platform/stores/settingsStore';

/** A built-in guest, so a small child never meets a setup form. Guests are not saved to history. */
const LITTLE_PLAYER: Player = {
  id: 'little-star',
  name: 'Little Star',
  avatar: '⭐',
  colour: '#f59e0b',
  ageGroup: '4-6',
  score: 0,
};

interface Props {
  game: GameDefinition;
  starting?: boolean;
  error?: string | null;
  onStart: (players: Player[], settings: GameSettings) => void;
  onCancel: () => void;
}

/** One big Play button for the Little Ones games (ages 3 to 5). */
export function LittleStart({ game, starting = false, error, onStart, onCancel }: Props) {
  const mode = useSettingsStore((s) => s.settings.difficultyMode);
  const meta = CATEGORY_META[game.category];
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 text-center">
      <span
        className={`flex size-32 items-center justify-center rounded-[2rem] ${meta.soft} ${meta.text}`}
      >
        <GameIcon name={game.icon} size={72} />
      </span>
      <div>
        <h1 className="text-3xl font-bold sm:text-4xl">{game.name}</h1>
        <p className="mt-2 text-lg text-muted">{game.description}</p>
      </div>
      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-2 font-bold text-red-800">
          {error}
        </p>
      )}
      <Button
        aria-label="Play"
        disabled={starting}
        onClick={() =>
          onStart([{ ...LITTLE_PLAYER }], { difficultyMode: mode, sharedDifficulty: 'easy' })
        }
        className="size-28 rounded-full p-0"
      >
        <Play aria-hidden size={56} fill="currentColor" />
      </Button>
      <Button variant="secondary" onClick={onCancel}>
        <ArrowLeft aria-hidden /> Back
      </Button>
    </div>
  );
}
