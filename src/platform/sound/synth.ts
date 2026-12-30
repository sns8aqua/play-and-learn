/**
 * Offline synthesis of the five sound cues (WebAudio oscillators and a short noise burst).
 * Nothing is downloaded and there are no third-party audio files, so there is no licence to track.
 * This module is loaded lazily (dynamic import) the first time a sound is actually played.
 */
export type Cue = 'tap' | 'correct' | 'incorrect' | 'dice' | 'win';

interface Tone {
  /** Start offset in seconds. */
  at: number;
  freq: number;
  dur: number;
  type?: OscillatorType;
  /** Relative loudness 0-1 before the master volume. */
  gain?: number;
}

const TONES: Record<Exclude<Cue, 'dice'>, Tone[]> = {
  tap: [{ at: 0, freq: 660, dur: 0.06, type: 'triangle', gain: 0.5 }],
  correct: [
    { at: 0, freq: 523.25, dur: 0.12, type: 'triangle' },
    { at: 0.1, freq: 783.99, dur: 0.22, type: 'triangle' },
  ],
  incorrect: [
    { at: 0, freq: 311.13, dur: 0.16, type: 'sine' },
    { at: 0.14, freq: 233.08, dur: 0.28, type: 'sine' },
  ],
  win: [
    { at: 0, freq: 523.25, dur: 0.14, type: 'triangle' },
    { at: 0.14, freq: 659.25, dur: 0.14, type: 'triangle' },
    { at: 0.28, freq: 783.99, dur: 0.14, type: 'triangle' },
    { at: 0.42, freq: 1046.5, dur: 0.5, type: 'triangle' },
  ],
};

/** Dice rattle: a handful of short clicks at fixed offsets (deterministic, no randomness). */
const RATTLE_AT = [0, 0.05, 0.1, 0.16, 0.22, 0.3];
const RATTLE_FREQ = [900, 700, 1100, 800, 1000, 650];

function scheduleTone(ctx: AudioContext, master: GainNode, t: Tone, start: number) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  const level = t.gain ?? 0.8;
  const from = start + t.at;
  osc.type = t.type ?? 'sine';
  osc.frequency.value = t.freq;
  // Quick attack and decay avoid clicks.
  env.gain.setValueAtTime(0.0001, from);
  env.gain.linearRampToValueAtTime(level, from + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, from + t.dur);
  osc.connect(env).connect(master);
  osc.start(from);
  osc.stop(from + t.dur + 0.02);
}

export function playCue(ctx: AudioContext, cue: Cue, volume: number): void {
  const master = ctx.createGain();
  master.gain.value = Math.min(1, Math.max(0, volume));
  master.connect(ctx.destination);
  const start = ctx.currentTime;
  if (cue === 'dice') {
    RATTLE_AT.forEach((at, i) =>
      scheduleTone(
        ctx,
        master,
        { at, freq: RATTLE_FREQ[i]!, dur: 0.04, type: 'square', gain: 0.35 },
        start,
      ),
    );
    return;
  }
  TONES[cue].forEach((t) => scheduleTone(ctx, master, t, start));
}
