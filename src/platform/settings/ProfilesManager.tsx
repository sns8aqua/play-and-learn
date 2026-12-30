import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { PlayerCard } from '@/components/PlayerCard';
import type { Profile } from '@/core/types';
import { ProfileForm } from '@/platform/setup/ProfileForm';
import { useHistoryStore } from '@/platform/stores/historyStore';
import { useProfilesStore } from '@/platform/stores/profilesStore';

const ICON_BTN =
  'flex min-h-touch min-w-touch items-center justify-center rounded-2xl text-slate-700 hover:bg-slate-100';

export function ProfilesManager() {
  const profiles = useProfilesStore((s) => s.profiles);
  const update = useProfilesStore((s) => s.updateProfile);
  const remove = useProfilesStore((s) => s.deleteProfile);
  const removeHistory = useHistoryStore((s) => s.removeProfile);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [deleting, setDeleting] = useState<Profile | null>(null);

  if (profiles.length === 0) {
    return <p className="text-slate-600">No saved profiles yet. Add one when you set up a game.</p>;
  }
  return (
    <>
      <ul aria-label="Profiles" className="flex flex-col gap-2">
        {profiles.map((p) => (
          <li key={p.id}>
            {editing?.id === p.id ? (
              <ProfileForm
                initial={p}
                takenColours={profiles.filter((o) => o.id !== p.id).map((o) => o.colour)}
                takenNames={profiles.filter((o) => o.id !== p.id).map((o) => o.name)}
                onCancel={() => setEditing(null)}
                submits={[
                  {
                    label: 'Save changes',
                    onSubmit: (v) => {
                      update(p.id, v);
                      setEditing(null);
                    },
                  },
                ]}
              />
            ) : (
              <PlayerCard player={p} subtitle={`Age ${p.ageGroup}`}>
                <button
                  type="button"
                  aria-label={`Edit ${p.name}`}
                  className={ICON_BTN}
                  onClick={() => setEditing(p)}
                >
                  <Pencil aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${p.name}`}
                  className={ICON_BTN}
                  onClick={() => setDeleting(p)}
                >
                  <Trash2 aria-hidden />
                </button>
              </PlayerCard>
            )}
          </li>
        ))}
      </ul>
      <ConfirmationDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? ''}?`}
        message="Their profile, wins and points will be removed from this device. This cannot be undone."
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            remove(deleting.id);
            removeHistory(deleting.id);
          }
          setDeleting(null);
        }}
      />
    </>
  );
}
