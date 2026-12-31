import { describe, expect, it } from 'vitest';
import { isAppTheme } from '@/core/validate';
import { THEMES } from './themes';

describe('themes', () => {
  it('lists Minimal and accepts every listed id', () => {
    expect(THEMES.map((t) => t.id)).toContain('minimal');
    for (const t of THEMES) expect(isAppTheme(t.id)).toBe(true);
  });
  it('rejects unknown theme ids', () => {
    expect(isAppTheme('neon')).toBe(false);
  });
});
