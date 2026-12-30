import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AgeGroup, Profile } from '@/core/types';
import { isObject, isProfileList } from '@/core/validate';
import { persistOptions } from './storage';

interface Data {
  profiles: Profile[];
}

interface ProfilesState extends Data {
  addProfile: (p: Omit<Profile, 'id' | 'createdAt'>) => Profile;
  updateProfile: (
    id: string,
    patch: Partial<Pick<Profile, 'name' | 'avatar' | 'colour' | 'ageGroup'>>,
  ) => void;
  deleteProfile: (id: string) => void;
  replaceAll: (profiles: Profile[]) => void;
}

const isData = (s: unknown): s is Data => isObject(s) && isProfileList(s.profiles);

export type NewProfile = { name: string; avatar: string; colour: string; ageGroup: AgeGroup };

export const useProfilesStore = create<ProfilesState>()(
  persist(
    (set) => ({
      profiles: [],
      addProfile: (p) => {
        const profile: Profile = { ...p, id: crypto.randomUUID(), createdAt: Date.now() };
        set((s) => ({ profiles: [...s.profiles, profile] }));
        return profile;
      },
      updateProfile: (id, patch) =>
        set((s) => ({ profiles: s.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      deleteProfile: (id) => set((s) => ({ profiles: s.profiles.filter((p) => p.id !== id) })),
      replaceAll: (profiles) => set({ profiles }),
    }),
    persistOptions<ProfilesState, Data>('profiles', isData, (s) => ({ profiles: s.profiles })),
  ),
);
