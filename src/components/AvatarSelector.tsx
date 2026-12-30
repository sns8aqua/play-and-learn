import { AVATARS } from '@/core/players';

interface Props {
  value: string;
  onChange: (avatar: string) => void;
}

export function AvatarSelector({ value, onChange }: Props) {
  return (
    <div role="radiogroup" aria-label="Avatar" className="grid grid-cols-6 gap-2">
      {AVATARS.map((a) => (
        <button
          key={a}
          type="button"
          role="radio"
          aria-checked={value === a}
          aria-label={`Avatar ${a}`}
          onClick={() => onChange(a)}
          className={`flex min-h-touch min-w-11 items-center justify-center rounded-2xl text-2xl ${
            value === a ? 'bg-brand-50 ring-4 ring-brand-600' : 'bg-surface ring-1 ring-edge-strong'
          }`}
        >
          {a}
        </button>
      ))}
    </div>
  );
}
