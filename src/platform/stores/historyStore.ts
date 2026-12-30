import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { appendCapped, applyRecord, removeProfileData, type Aggregates } from '@/core/history';
import type { GameRecord } from '@/core/types';
import { isHistoryData } from '@/core/validate';
import { persistOptions, requestPersistenceOnce } from './storage';

interface Data {
  records: GameRecord[];
  aggregates: Aggregates;
}

interface HistoryState extends Data {
  record: (r: GameRecord) => void;
  removeProfile: (profileId: string) => void;
  replace: (data: Data) => void;
  reset: () => void;
}

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set) => ({
      records: [],
      aggregates: {},
      record: (r) => {
        set((s) => ({
          records: appendCapped(s.records, r),
          aggregates: applyRecord(s.aggregates, r),
        }));
        requestPersistenceOnce();
      },
      removeProfile: (profileId) =>
        set((s) => removeProfileData(s.records, s.aggregates, profileId)),
      replace: (data) => set({ records: data.records, aggregates: data.aggregates }),
      reset: () => set({ records: [], aggregates: {} }),
    }),
    persistOptions<HistoryState, Data>('history', isHistoryData, (s) => ({
      records: s.records,
      aggregates: s.aggregates,
    })),
  ),
);
