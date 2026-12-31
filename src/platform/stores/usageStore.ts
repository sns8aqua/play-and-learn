import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addPlay, addTime, EMPTY_USAGE, type UsageData } from '@/core/usage';
import { isUsageData } from '@/core/validate';
import { persistOptions } from './storage';

interface UsageState extends UsageData {
  addTime: (now: number, ms: number, gameId: string | null) => void;
  addPlay: (now: number, gameId: string) => void;
  reset: () => void;
}

/** Last three days of device usage. Local only; never part of a backup or sent anywhere. */
export const useUsageStore = create<UsageState>()(
  persist(
    (set) => ({
      ...EMPTY_USAGE,
      addTime: (now, ms, gameId) => set((s) => addTime({ days: s.days }, now, ms, gameId)),
      addPlay: (now, gameId) => set((s) => addPlay({ days: s.days }, now, gameId)),
      reset: () => set({ days: {} }),
    }),
    persistOptions<UsageState, UsageData>('usage', isUsageData, (s) => ({ days: s.days })),
  ),
);
