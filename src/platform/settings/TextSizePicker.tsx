import type { TextSize } from '@/core/types';
import { useSettingsStore } from '@/platform/stores/settingsStore';

const SIZES: { id: TextSize; label: string; sample: string }[] = [
  { id: 'small', label: 'Smaller', sample: 'text-sm' },
  { id: 'normal', label: 'Normal', sample: 'text-lg' },
  { id: 'large', label: 'Bigger', sample: 'text-2xl' },
];

/** Three big choices rather than a slider: easy to tap, easy to undo, no values to guess. */
export function TextSizePicker() {
  const size = useSettingsStore((s) => s.settings.textSize ?? 'normal');
  const update = useSettingsStore((s) => s.update);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 font-bold">Text size</legend>
      <p className="mb-3 text-sm text-muted">Makes all text and buttons smaller or bigger.</p>
      <div className="grid grid-cols-3 gap-2">
        {SIZES.map(({ id, label, sample }) => (
          <label key={id} className="relative min-w-0 cursor-pointer">
            <input
              type="radio"
              name="text-size"
              value={id}
              checked={size === id}
              onChange={() => update({ textSize: id })}
              className="peer sr-only"
              aria-label={`${label} text`}
            />
            <span className="flex h-full min-h-touch flex-col items-center justify-center rounded-2xl border-2 border-edge bg-surface px-2 py-2 font-bold peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-600 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-brand-600">
              <span aria-hidden className={`font-display leading-none ${sample}`}>
                Aa
              </span>
              <span className="text-sm">{label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
