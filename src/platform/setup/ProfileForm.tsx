import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AvatarSelector } from '@/components/AvatarSelector';
import { Button } from '@/components/Button';
import { ColourPicker } from '@/components/ColourPicker';
import {
  AGE_GROUPS,
  AVATARS,
  MAX_NAME_LENGTH,
  colourLabel,
  nextFreeColour,
  normaliseName,
  validateName,
} from '@/core/players';
import type { AgeGroup } from '@/core/types';

export interface ProfileValues {
  name: string;
  avatar: string;
  colour: string;
  ageGroup: AgeGroup;
}

interface Props {
  initial?: ProfileValues;
  takenColours?: readonly string[];
  takenNames?: readonly string[];
  /** Each entry renders a submit button; the first is the primary action. */
  submits: { label: string; onSubmit: (v: ProfileValues) => void }[];
  onCancel: () => void;
}

export function ProfileForm({
  initial,
  takenColours = [],
  takenNames = [],
  submits,
  onCancel,
}: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [avatar, setAvatar] = useState(
    // Distinct by default: each new player in the lineup gets the next avatar, so players are never told apart by colour alone.
    initial?.avatar ?? AVATARS[takenColours.length % AVATARS.length]!,
  );
  const [colour, setColour] = useState(initial?.colour ?? nextFreeColour(takenColours));
  const [ageGroup, setAgeGroup] = useState<AgeGroup>(initial?.ageGroup ?? '7-9');
  // A new player gets a free avatar and colour automatically, so the pickers start folded away
  // (the form fits a phone screen); editing a profile opens them.
  const [lookOpen, setLookOpen] = useState(initial !== undefined);

  const clean = normaliseName(name);
  const issue = name === '' ? null : validateName(name);
  const duplicate = takenNames.some((n) => n.toLowerCase() === clean.toLowerCase());
  const reason = issue?.message ?? (duplicate ? `"${clean}" is already used.` : null);
  const canSubmit = clean.length > 0 && !reason;

  return (
    <form
      className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) submits[0]!.onSubmit({ name: clean, avatar, colour, ageGroup });
      }}
    >
      <label className="flex flex-col gap-1 font-bold">
        Name
        <input
          value={name}
          maxLength={MAX_NAME_LENGTH + 10}
          onChange={(e) => setName(e.target.value)}
          className="min-h-touch rounded-2xl border-2 border-edge-strong px-4 text-base font-normal"
        />
      </label>
      {reason && (
        <p role="alert" className="text-sm font-bold text-red-700">
          {reason}
        </p>
      )}
      <label className="flex flex-col gap-1 font-bold">
        Age group
        <select
          value={ageGroup}
          onChange={(e) => setAgeGroup(e.target.value as AgeGroup)}
          className="min-h-touch rounded-2xl border-2 border-edge-strong bg-surface px-4 text-base font-normal"
        >
          {AGE_GROUPS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
      <details
        open={lookOpen}
        onToggle={(e) => setLookOpen(e.currentTarget.open)}
        className="group rounded-2xl ring-1 ring-edge-strong"
      >
        <summary className="flex min-h-touch cursor-pointer list-none items-center gap-3 rounded-2xl px-3 py-1 font-bold [&::-webkit-details-marker]:hidden">
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-soft text-2xl"
            style={{ boxShadow: `0 0 0 4px ${colour}` }}
          >
            {avatar}
          </span>
          <span className="flex-1">
            Avatar and colour
            <span className="sr-only">
              : {avatar}, {colourLabel(colour)}
            </span>
          </span>
          <span className="text-sm text-brand-700">Change</span>
          <ChevronDown
            aria-hidden
            size={20}
            className="transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="flex flex-col gap-3 p-3 pt-1">
          <AvatarSelector value={avatar} onChange={setAvatar} />
          <ColourPicker value={colour} onChange={setColour} taken={takenColours} />
        </div>
      </details>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        {submits.map((s, i) => (
          <Button
            key={s.label}
            variant={i === 0 ? 'primary' : 'secondary'}
            disabled={!canSubmit}
            onClick={() => canSubmit && s.onSubmit({ name: clean, avatar, colour, ageGroup })}
          >
            {s.label}
          </Button>
        ))}
      </div>
    </form>
  );
}
