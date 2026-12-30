import type { ReactNode } from 'react';

interface Props {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}

export function ToggleRow({ label, hint, checked, disabled = false, onChange }: Props) {
  return (
    <label
      className={`flex min-h-touch items-center justify-between gap-4 ${disabled ? 'opacity-60' : 'cursor-pointer'}`}
    >
      <span>
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-11 shrink-0 accent-brand-600"
      />
    </label>
  );
}

export function SettingsCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="pal-settings-card flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card"
    >
      <h2 className="text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}
