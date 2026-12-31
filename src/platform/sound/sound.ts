import type { Cue } from './synth';

export type { Cue } from './synth';

interface Options {
  /** Global switch (AppSettings.soundOn). */
  enabled: boolean;
  /** 0-1 (AppSettings.volume). */
  volume: number;
}

let context: AudioContext | null = null;
let synth: Promise<typeof import('./synth')> | null = null;
let activated = false;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

/** An open audio output keeps the phone's audio hardware awake; sleep it once cues have finished. */
const IDLE_SUSPEND_MS = 3000;

/** Browsers block audio until the user has interacted; we also never start earlier ourselves. */
function markActivated() {
  activated = true;
}
if (typeof window !== 'undefined') {
  for (const type of ['pointerdown', 'keydown', 'touchstart'] as const) {
    window.addEventListener(type, markActivated, { once: true, capture: true });
  }
}

function hasUserGesture(): boolean {
  return (
    activated || (typeof navigator !== 'undefined' && !!navigator.userActivation?.hasBeenActive)
  );
}

export function soundSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.AudioContext === 'function';
}

/** Plays a cue if sound is on, the device supports it and the user has already interacted. */
export async function playCue(cue: Cue, { enabled, volume }: Options): Promise<void> {
  if (!enabled || volume <= 0 || !soundSupported() || !hasUserGesture()) return;
  try {
    context ??= new window.AudioContext();
    if (context.state === 'suspended') await context.resume();
    synth ??= import('./synth'); // lazy: the synth code only loads when a sound is first needed
    (await synth).playCue(context, cue, volume);
    clearTimeout(idleTimer);
    const ctx = context;
    idleTimer = setTimeout(() => {
      try {
        if (ctx.state === 'running') void ctx.suspend().catch(() => undefined);
      } catch {
        // Nothing to do: a context that cannot sleep just stays open.
      }
    }, IDLE_SUSPEND_MS);
  } catch {
    // Audio is a nicety: never let it interrupt play.
  }
}

/** Test helper: forget the context and the gesture state. */
export function resetSoundForTests() {
  clearTimeout(idleTimer);
  context = null;
  synth = null;
  activated = false;
}

/** Test helper: pretend the user has interacted. */
export function markActivatedForTests() {
  activated = true;
}
