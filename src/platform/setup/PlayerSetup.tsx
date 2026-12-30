import { useState } from 'react';
import { Plus, UserRound } from 'lucide-react';
import { Button } from '@/components/Button';
import { createBotPlayer, humanLimits } from '@/core/players';
import type {
  Difficulty,
  DifficultyMode,
  GameDefinition,
  GameSettings,
  Player,
} from '@/core/types';
import { useProfilesStore } from '@/platform/stores/profilesStore';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { BotOption } from './BotOption';
import { DifficultyFieldset } from './DifficultyFieldset';
import { LineupList } from './LineupList';
import { ProfileForm } from './ProfileForm';
import { SavedProfiles } from './SavedProfiles';
import { useLineup } from './useLineup';

interface Props {
  game: GameDefinition;
  starting?: boolean;
  error?: string | null;
  onStart: (players: Player[], settings: GameSettings) => void;
  onCancel: () => void;
}

export function PlayerSetup({ game, starting = false, error, onStart, onCancel }: Props) {
  const profiles = useProfilesStore((s) => s.profiles);
  const addProfile = useProfilesStore((s) => s.addProfile);
  const defaultMode = useSettingsStore((s) => s.settings.difficultyMode);
  const [withBot, setWithBot] = useState(false);
  const [botLevel, setBotLevel] = useState<Difficulty>('medium');
  const bot = game.supportsBot === true && withBot;
  const limits = humanLimits({ min: game.minPlayers, max: game.maxPlayers }, bot);
  const lineup = useLineup(limits);
  const [mode, setMode] = useState<DifficultyMode>(defaultMode);
  const [shared, setShared] = useState<GameSettings['sharedDifficulty']>('medium');
  const [adding, setAdding] = useState(false);

  const usedProfiles = new Set(lineup.slots.map((s) => s.profileId));
  const names = lineup.slots.map((s) => s.name);
  const reason = lineup.issues[0]?.message;
  const valid = lineup.issues.length === 0;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <header>
        <h1 className="text-3xl font-bold sm:text-4xl">{game.name}</h1>
        <p className="text-muted">
          Who is playing?{' '}
          {game.minPlayers === game.maxPlayers
            ? game.minPlayers
            : `${game.minPlayers}–${game.maxPlayers}`}{' '}
          {game.maxPlayers === 1 ? 'player' : 'players'}.
        </p>
      </header>

      <SavedProfiles
        profiles={profiles}
        used={usedProfiles}
        full={lineup.full}
        onAdd={lineup.addSaved}
      />

      <section aria-label="Lineup" className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">
          Lineup ({lineup.slots.length}/{limits.max})
        </h2>
        {lineup.slots.length === 0 && <p className="text-muted">Nobody added yet.</p>}
        <LineupList
          slots={lineup.slots}
          showDifficulty={game.usesEducationEngine && mode === 'individual'}
          onRemove={lineup.remove}
          onColour={lineup.setColour}
          onDifficulty={lineup.setDifficulty}
        />
      </section>

      {adding ? (
        <ProfileForm
          takenColours={lineup.colours}
          takenNames={names}
          onCancel={() => setAdding(false)}
          submits={[
            {
              label: 'Save profile & add',
              onSubmit: (v) => {
                lineup.addSaved(addProfile(v));
                setAdding(false);
              },
            },
            {
              label: 'Play as guest',
              onSubmit: (v) => {
                lineup.addGuest(v);
                setAdding(false);
              },
            },
          ]}
        />
      ) : (
        <Button variant="secondary" disabled={lineup.full} onClick={() => setAdding(true)}>
          <Plus aria-hidden /> Add new player
        </Button>
      )}
      {lineup.full && !adding && <p className="text-sm text-muted">The game is full.</p>}

      {game.supportsBot && (
        <BotOption on={withBot} level={botLevel} onToggle={setWithBot} onLevel={setBotLevel} />
      )}
      {game.usesEducationEngine && (
        <DifficultyFieldset mode={mode} shared={shared} onMode={setMode} onShared={setShared} />
      )}

      <div className="flex flex-col gap-2">
        {!valid && (
          <p role="status" className="flex items-center gap-2 font-bold text-amber-800">
            <UserRound size={20} aria-hidden /> {reason}
          </p>
        )}
        {error && (
          <p role="alert" className="font-bold text-red-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onCancel}>
            Back
          </Button>
          <Button
            disabled={!valid || starting}
            onClick={() => {
              const humans: Player[] = lineup.slots.map((s) => ({ ...s, score: 0 }));
              const computer = bot ? [createBotPlayer(botLevel, lineup.colours)] : [];
              onStart([...humans, ...computer], { difficultyMode: mode, sharedDifficulty: shared });
            }}
          >
            {starting ? 'Starting…' : 'Start game'}
          </Button>
        </div>
      </div>
    </div>
  );
}
