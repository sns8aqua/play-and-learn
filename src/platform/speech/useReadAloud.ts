import { useEffect } from 'react';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { speak, speechSupported, stopSpeaking } from './speech';

/**
 * Read-aloud for a piece of text. `available` is false when the device has no speech
 * synthesis or the setting is off, so callers hide their button. With `auto`, the text is
 * read once when it appears (the player's tap that opened it counts as the gesture).
 */
export function useReadAloud(text: string, auto = true) {
  const setting = useSettingsStore((s) => s.settings.readAloud);
  const available = setting && speechSupported();
  useEffect(() => {
    if (!available || !auto) return;
    speak(text);
    return stopSpeaking;
  }, [available, auto, text]);
  return { available, read: () => speak(text) };
}
