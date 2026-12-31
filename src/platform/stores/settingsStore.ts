import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AppSettings } from '@/core/types';
import { isAppSettings, isObject } from '@/core/validate';
import { persistOptions } from './storage';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'classic',
  textSize: 'normal',
  soundOn: false,
  volume: 0.6,
  reducedMotion: 'system',
  readAloud: false,
  difficultyMode: 'individual',
  snakesExactRoll: false,
};

interface Data {
  settings: AppSettings;
}

interface SettingsState extends Data {
  update: (patch: Partial<AppSettings>) => void;
  replace: (settings: AppSettings) => void;
  reset: () => void;
}

const isData = (s: unknown): s is Data => isObject(s) && isAppSettings(s.settings);

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,
      update: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      replace: (settings) => set({ settings }),
      reset: () => set({ settings: DEFAULT_SETTINGS }),
    }),
    persistOptions<SettingsState, Data>('settings', isData, (s) => ({ settings: s.settings })),
  ),
);
