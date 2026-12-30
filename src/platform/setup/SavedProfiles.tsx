import { PlayerCard } from '@/components/PlayerCard';
import type { Profile } from '@/core/types';

interface Props {
  profiles: Profile[];
  used: ReadonlySet<string | undefined>;
  full: boolean;
  onAdd: (p: Profile) => void;
}

/** Saved profiles that can be tapped into the lineup. */
export function SavedProfiles({ profiles, used, full, onAdd }: Props) {
  if (profiles.length === 0) return null;
  return (
    <section aria-label="Saved profiles" className="flex flex-col gap-2">
      <h2 className="text-xl font-bold">Saved profiles</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {profiles.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              aria-label={`Add ${p.name}`}
              disabled={used.has(p.id) || full}
              onClick={() => onAdd(p)}
              className="w-full text-left disabled:opacity-40"
            >
              <PlayerCard player={p} subtitle={used.has(p.id) ? 'Added' : 'Tap to add'} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
