import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dice } from '@/components/Dice';
import { SettingsPage } from '@/platform/pages/SettingsPage';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { resetStores } from '@/test/fixtures';
import { markActivatedForTests, playCue, resetSoundForTests } from './sound';

const created: FakeContext[] = [];
class FakeContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  oscillators = 0;
  masterGains: number[] = [];
  constructor() {
    created.push(this);
  }
  resume = () => Promise.resolve();
  suspendCalls = 0;
  suspend = () => {
    this.suspendCalls += 1;
    this.state = 'suspended';
    return Promise.resolve();
  };
  createOscillator = () => {
    this.oscillators += 1;
    const o = {
      type: '',
      frequency: { value: 0 },
      connect: (n: unknown) => n,
      start() {},
      stop() {},
    };
    return o;
  };
  createGain = () => {
    const g = {
      gain: {
        value: 1,
        setValueAtTime() {},
        linearRampToValueAtTime() {},
        exponentialRampToValueAtTime() {},
      },
      connect: (n: unknown) => n,
    };
    this.masterGains.push(0);
    return g;
  };
}

const settle = () => new Promise((r) => setTimeout(r, 0));
const on = (soundOn: boolean, volume = 0.5) =>
  useSettingsStore.setState((s) => ({ settings: { ...s.settings, soundOn, volume } }));

beforeEach(() => {
  resetStores();
  resetSoundForTests();
  created.length = 0;
  vi.stubGlobal('AudioContext', FakeContext);
  window.AudioContext = FakeContext as unknown as typeof AudioContext;
});
afterEach(() => vi.unstubAllGlobals());

describe('sound', () => {
  it('is off by default: nothing is created or played', async () => {
    await playCue('tap', { enabled: false, volume: 1 });
    expect(created).toHaveLength(0);
  });

  it('never plays before the first user gesture', async () => {
    await playCue('tap', { enabled: true, volume: 1 });
    expect(created).toHaveLength(0);
  });

  it('plays a cue after a gesture and honours volume 0 as mute', async () => {
    const { markActivatedForTests } = await import('./sound');
    markActivatedForTests();
    await playCue('correct', { enabled: true, volume: 0 });
    expect(created).toHaveLength(0);
    await playCue('correct', { enabled: true, volume: 0.4 });
    expect(created).toHaveLength(1);
    expect(created[0]!.oscillators).toBe(2);
  });

  it('dice component plays the rattle only when sound is on', async () => {
    const { markActivatedForTests } = await import('./sound');
    markActivatedForTests();
    const onRoll = vi.fn();
    render(<Dice value={null} onRoll={onRoll} />);
    await userEvent.click(screen.getByRole('button', { name: /Roll dice/ }));
    await settle();
    expect(onRoll).toHaveBeenCalledOnce();
    expect(created).toHaveLength(0);

    act(() => on(true));
    await userEvent.click(screen.getByRole('button', { name: /Roll dice/ }));
    await waitFor(() => expect(created[0]?.oscillators).toBeGreaterThanOrEqual(6));
  });

  it('the settings toggle persists the sound choice to storage', async () => {
    render(<SettingsPage />);
    await userEvent.click(screen.getByRole('switch', { name: /Sound/ }));
    expect(useSettingsStore.getState().settings.soundOn).toBe(true);
    const stored = Object.entries(localStorage).find(([k]) => k.includes('settings'));
    expect(stored?.[1]).toContain('"soundOn":true');
    await userEvent.click(screen.getByRole('switch', { name: /Sound/ }));
    expect(useSettingsStore.getState().settings.soundOn).toBe(false);
  });
});

describe('idle audio', () => {
  it('suspends the audio context a few seconds after the last cue', async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal('AudioContext', FakeContext);
      markActivatedForTests();
      await playCue('tap', { enabled: true, volume: 0.5 });
      const ctx = created.at(-1)!;
      expect(ctx.suspendCalls).toBe(0);
      await vi.advanceTimersByTimeAsync(3100);
      expect(ctx.suspendCalls).toBe(1);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
});
