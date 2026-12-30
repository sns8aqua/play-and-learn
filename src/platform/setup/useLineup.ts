import { useMemo, useState } from 'react';
import { nextFreeColour, validatePlayers, type PlayerLimits } from '@/core/players';
import type { Difficulty, Player, Profile } from '@/core/types';
import type { ProfileValues } from './ProfileForm';

export type Slot = Omit<Player, 'score'>;

export function useLineup(limits: PlayerLimits) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const issues = useMemo(() => validatePlayers(slots, limits), [slots, limits]);
  const colours = slots.map((s) => s.colour);
  const full = slots.length >= limits.max;

  const add = (v: ProfileValues, profileId?: string) =>
    setSlots((cur) => [
      ...cur,
      {
        id: crypto.randomUUID(),
        ...v,
        // Keep colours unique: a saved colour that is already taken is swapped for a free one.
        colour: cur.some((s) => s.colour === v.colour)
          ? nextFreeColour(cur.map((s) => s.colour))
          : v.colour,
        ...(profileId ? { profileId } : {}),
      },
    ]);

  return {
    slots,
    issues,
    colours,
    full,
    addSaved: (p: Profile) => add(p, p.id),
    addGuest: (v: ProfileValues) => add(v),
    remove: (id: string) => setSlots((cur) => cur.filter((s) => s.id !== id)),
    setColour: (id: string, colour: string) =>
      setSlots((cur) => cur.map((s) => (s.id === id ? { ...s, colour } : s))),
    setDifficulty: (id: string, difficulty: Difficulty | undefined) =>
      setSlots((cur) => cur.map((s) => (s.id === id ? { ...s, difficulty } : s))),
  };
}
