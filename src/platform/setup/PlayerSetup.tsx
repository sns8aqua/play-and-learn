import { useState } from 'react';
import { Plus, UserRound } from 'lucide-react';
import { Button } from '@/components/Button';
import { PlayerCard } from '@/components/PlayerCard';
import type { DifficultyMode, GameDefinition, GameSettings, Player } from '@/core/types';
import { useProfilesStore } from '@/platform/stores/profilesStore';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { LineupList } from './LineupList';
import { ProfileForm } from './ProfileForm';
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
  const lineup = useLineup({ min: game.minPlayers, max: game.maxPlayers });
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
        <h1 className="text-4xl font-bold">{game.name}</h1>
        <p className="text-slate-600">
          Who is playing?{' '}
          {game.minPlayers === game.maxPlayers
            ? game.minPlayers
            : `${game.minPlayers}–${game.maxPlayers}`}{' '}
          {game.maxPlayers === 1 ? 'player' : 'players'}.
        </p>
      </header>

      {profiles.length > 0 && (
        <section aria-label="Saved profiles" className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">Saved profiles</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {profiles.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-label={`Add ${p.name}`}
                  disabled={usedProfiles.has(p.id) || lineup.full}
                  onClick={() => lineup.addSaved(p)}
                  className="w-full text-left disabled:opacity-40"
                >
                  <PlayerCard
                    player={p}
                    subtitle={usedProfiles.has(p.id) ? 'Added' : 'Tap to add'}
                  />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Lineup" className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">
          Lineup ({lineup.slots.length}/{game.maxPlayers})
        </h2>
        {lineup.slots.length === 0 && <p className="text-slate-600">Nobody added yet.</p>}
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
      {lineup.full && !adding && <p className="text-sm text-slate-600">The game is full.</p>}

      {game.usesEducationEngine && (
        <fieldset className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-card">
          <legend className="px-1 text-lg font-bold">Difficulty</legend>
          <label className="flex min-h-touch items-center gap-3">
            <input
              type="radio"
              className="h-6 w-6 shrink-0 accent-brand-600"
              name="mode"
              checked={mode === 'individual'}
              onChange={() => setMode('individual')}
            />
            Each player gets questions for their age
          </label>
          <label className="flex min-h-touch items-center gap-3">
            <input
              type="radio"
              className="h-6 w-6 shrink-0 accent-brand-600"
              name="mode"
              checked={mode === 'shared'}
              onChange={() => setMode('shared')}
            />
            Same difficulty for everyone
          </label>
          {mode === 'shared' && (
            <select
              aria-label="Shared difficulty"
              value={shared}
              onChange={(e) => setShared(e.target.value as GameSettings['sharedDifficulty'])}
              className="min-h-touch rounded-2xl border-2 border-indigo-200 bg-white px-4"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          )}
        </fieldset>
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
            onClick={() =>
              onStart(
                lineup.slots.map((s) => ({ ...s, score: 0 })),
                { difficultyMode: mode, sharedDifficulty: shared },
              )
            }
          >
            {starting ? 'Starting…' : 'Start game'}
          </Button>
        </div>
      </div>
    </div>
  );
}
