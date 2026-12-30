import { Palette } from 'lucide-react';
import { isAppTheme } from '@/core/validate';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { THEMES } from './themes';

/** Native select keeps the quick picker keyboard- and touch-friendly without a custom popover. */
export function ThemeQuickSwitch({ className = 'mb-4 ml-auto' }: { className?: string }) {
  const theme = useSettingsStore((s) => s.settings.theme ?? 'classic');
  const update = useSettingsStore((s) => s.update);
  return (
    <label
      className={`${className} flex w-fit max-w-full items-center gap-2 rounded-2xl border border-brand-200 bg-surface pl-3 text-sm font-bold text-brand-700 shadow-sm`}
    >
      <Palette size={20} aria-hidden />
      <span>Theme</span>
      <select
        aria-label="Colour theme"
        value={theme}
        onChange={(e) => {
          if (isAppTheme(e.target.value)) update({ theme: e.target.value });
        }}
        className="min-h-touch min-w-0 rounded-2xl bg-surface pr-3 pl-1 text-base text-brand-700"
      >
        {THEMES.map(({ id, icon, name }) => (
          <option key={id} value={id}>
            {icon} {name}
          </option>
        ))}
      </select>
    </label>
  );
}
