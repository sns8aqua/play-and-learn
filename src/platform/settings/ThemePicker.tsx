import { Check } from 'lucide-react';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { THEMES } from '@/platform/theme/themes';

export function ThemePicker() {
  const theme = useSettingsStore((s) => s.settings.theme ?? 'classic');
  const update = useSettingsStore((s) => s.update);

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 font-bold">Colour theme</legend>
      <p className="mb-3 text-sm text-muted">Pick your favourite. Saved on this device.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {THEMES.map(({ id, icon, name, description }) => (
          <label key={id} className="relative min-w-0 cursor-pointer">
            <input
              type="radio"
              name="theme"
              value={id}
              checked={theme === id}
              onChange={() => update({ theme: id })}
              className="peer sr-only"
              aria-label={`${name} theme`}
            />
            <span
              data-theme={id}
              className="flex h-full flex-col overflow-hidden rounded-2xl border-2 border-edge bg-surface text-ink peer-checked:border-brand-600 peer-checked:ring-2 peer-checked:ring-brand-600 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-brand-600"
            >
              <span
                className="pal-theme-preview flex h-24 items-center justify-center gap-2 border-b border-edge"
                aria-hidden="true"
              >
                <span className="text-4xl">{icon}</span>
                <span className="flex gap-1">
                  <span className="h-8 w-4 rounded-full bg-geography-100" />
                  <span className="mt-3 h-8 w-4 rounded-full bg-party-100" />
                  <span className="h-8 w-4 rounded-full bg-brain-100" />
                </span>
              </span>
              <span className="flex flex-1 flex-col gap-1 p-3">
                <span className="flex items-center justify-between gap-1 font-bold">
                  {name}
                  {theme === id && <Check size={20} aria-hidden="true" />}
                </span>
                <span className="text-sm text-muted">{description}</span>
                <span className="mt-auto pt-2 text-xs font-bold text-brand-700">
                  {theme === id ? 'Selected' : id === 'classic' ? 'Default theme' : 'Choose theme'}
                </span>
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
