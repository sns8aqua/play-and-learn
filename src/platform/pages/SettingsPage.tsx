import { Volume2 } from 'lucide-react';
import { Button } from '@/components/Button';
import type { AppSettings } from '@/core/types';
import { BackupSection } from '@/platform/settings/BackupSection';
import { ProfilesManager } from '@/platform/settings/ProfilesManager';
import { TextSizePicker } from '@/platform/settings/TextSizePicker';
import { ThemePicker } from '@/platform/settings/ThemePicker';
import { SettingsCard, ToggleRow } from '@/platform/settings/ToggleRow';
import { speechSupported } from '@/platform/speech/speech';
import { useSound } from '@/platform/sound/useSound';
import { useSettingsStore } from '@/platform/stores/settingsStore';

const SELECT = 'min-h-touch rounded-2xl border-2 border-edge-strong bg-surface px-4 text-base';

export function SettingsPage() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const { play } = useSound();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <h1 className="text-3xl font-bold sm:text-4xl">Settings</h1>

      <SettingsCard title="Sound & reading">
        <ToggleRow
          label="Sound"
          hint="Off by default. Nothing plays until you turn it on."
          checked={settings.soundOn}
          onChange={(v) => update({ soundOn: v })}
        />
        <label className="flex flex-col gap-1 font-bold">
          Volume
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            disabled={!settings.soundOn}
            onChange={(e) => update({ volume: Number(e.target.value) })}
            className="min-h-touch accent-brand-600 disabled:opacity-40"
          />
        </label>
        <Button
          variant="secondary"
          silent
          disabled={!settings.soundOn}
          onClick={() => play('correct')}
          className="self-start"
        >
          <Volume2 aria-hidden /> Play a sample sound
        </Button>
        <ToggleRow
          label="Read aloud"
          hint={
            speechSupported()
              ? 'Reads questions out loud and adds a Listen button.'
              : 'Not available on this device or browser.'
          }
          disabled={!speechSupported()}
          checked={settings.readAloud && speechSupported()}
          onChange={(v) => update({ readAloud: v })}
        />
      </SettingsCard>

      <SettingsCard title="Display">
        <TextSizePicker />
        <ThemePicker />
        <label className="flex flex-col gap-1 font-bold">
          Reduced motion
          <select
            value={settings.reducedMotion}
            onChange={(e) =>
              update({ reducedMotion: e.target.value as AppSettings['reducedMotion'] })
            }
            className={SELECT}
          >
            <option value="system">Follow my device</option>
            <option value="on">Always reduce motion</option>
            <option value="off">Always allow motion</option>
          </select>
        </label>
      </SettingsCard>

      <SettingsCard title="Gameplay">
        <label className="flex flex-col gap-1 font-bold">
          Default difficulty mode
          <select
            value={settings.difficultyMode}
            onChange={(e) =>
              update({ difficultyMode: e.target.value as AppSettings['difficultyMode'] })
            }
            className={SELECT}
          >
            <option value="individual">Each player by age</option>
            <option value="shared">Same for everyone</option>
          </select>
        </label>
        <ToggleRow
          label="Snakes & Ladders: exact roll to finish"
          checked={settings.snakesExactRoll}
          onChange={(v) => update({ snakesExactRoll: v })}
        />
      </SettingsCard>

      <SettingsCard title="Profiles">
        <ProfilesManager />
      </SettingsCard>

      <SettingsCard title="Your data">
        <p className="text-muted">
          Everything is stored on this device only. Export a backup to keep it safe or move it to
          another device.
        </p>
        <BackupSection />
      </SettingsCard>
    </div>
  );
}
