import { useLayoutEffect } from 'react';
import { useSettingsStore } from '@/platform/stores/settingsStore';

/** Apply before paint so saved themes never flash the default on route changes. */
export function useSyncThemeAttribute(): void {
  const theme = useSettingsStore((s) => s.settings.theme ?? 'classic');
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}

/** `data-text-size` on <html> scales the root font size (see index.css). */
export function useSyncTextSizeAttribute(): void {
  const size = useSettingsStore((s) => s.settings.textSize ?? 'normal');
  useLayoutEffect(() => {
    document.documentElement.dataset.textSize = size;
  }, [size]);
}
