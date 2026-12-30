import { useCallback } from 'react';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { playCue, type Cue } from './sound';

/** Shared sound hook for components and game views. Respects the global mute and volume. */
export function useSound(): { play: (cue: Cue) => void } {
  const enabled = useSettingsStore((s) => s.settings.soundOn);
  const volume = useSettingsStore((s) => s.settings.volume);
  const play = useCallback(
    (cue: Cue) => {
      void playCue(cue, { enabled, volume });
    },
    [enabled, volume],
  );
  return { play };
}
