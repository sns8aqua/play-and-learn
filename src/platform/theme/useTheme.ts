import { useLayoutEffect } from 'react';
import { useSettingsStore } from '@/platform/stores/settingsStore';

/** Apply before paint so saved themes never flash the default on route changes. */
export function useSyncThemeAttribute(): void {
  const theme = useSettingsStore((s) => s.settings.theme ?? 'classic');
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}
