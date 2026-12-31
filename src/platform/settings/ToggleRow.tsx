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
      {/* A real checkbox (keyboard, screen readers, forms) laid invisibly over a drawn switch:
          phones ignore the size of a native checkbox and show a small empty square. */}
      <span className="relative inline-flex min-h-touch shrink-0 items-center">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
        />
        <span
          aria-hidden
          className="flex h-8 w-14 items-center rounded-full bg-slate-500 p-1 transition-colors peer-checked:bg-brand-600 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600 peer-checked:*:translate-x-6"
        >
          <span className="size-6 rounded-full bg-white shadow transition-transform" />
        </span>
      </span>
    </label>
  );
}

export function SettingsCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="pal-settings-card flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card"
    >
      <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
      {children}
    </section>
  );
}
