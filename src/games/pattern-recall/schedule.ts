import type { AgeGroup } from '@/core/types';

/**
 * Playback timing for Pattern Recall (pure, so the flash rate can be unit-tested). The engine
 * never sees time; the view runs this schedule with timers.
 */
export interface PlaybackSpeed {
  /** Pause before the first tile lights up. */
  leadInMs: number;
  /** How long a tile stays lit. */
  onMs: number;
  /** Dark pause between two tiles. */
  gapMs: number;
}

/** WCAG 2.3.1 (Three Flashes): never more than three flashes in any one-second period. */
export const MAX_FLASHES_PER_SECOND = 3;
/** Shortest allowed time from one flash onset to the next (1000 / 3, rounded up). */
export const MIN_FLASH_PERIOD_MS = Math.ceil(1000 / MAX_FLASHES_PER_SECOND);

/** Slower for younger players. Every period (on + gap) is well above MIN_FLASH_PERIOD_MS. */
export const SPEED_BY_AGE: Record<AgeGroup, PlaybackSpeed> = {
  '4-6': { leadInMs: 700, onMs: 800, gapMs: 400 },
  '7-9': { leadInMs: 600, onMs: 700, gapMs: 350 },
  '10-12': { leadInMs: 600, onMs: 600, gapMs: 300 },
  '13+': { leadInMs: 500, onMs: 500, gapMs: 250 },
  adult: { leadInMs: 500, onMs: 450, gapMs: 200 },
};

export interface Flash {
  /** Position in the sequence (0-based). */
  step: number;
  tile: number;
  /** Milliseconds from the start of playback. */
  at: number;
  until: number;
}

export interface Playback {
  flashes: Flash[];
  /** When the playback is over and the player may repeat it. */
  totalMs: number;
}

/**
 * Flash times for a sequence. The period is clamped to MIN_FLASH_PERIOD_MS, so even a speed
 * that is too fast can never exceed the flash limit.
 */
export function playbackSchedule(sequence: readonly number[], speed: PlaybackSpeed): Playback {
  const period = Math.max(speed.onMs + speed.gapMs, MIN_FLASH_PERIOD_MS);
  const onMs = Math.min(speed.onMs, period - 1);
  const flashes = sequence.map((tile, step) => {
    const at = speed.leadInMs + step * period;
    return { step, tile, at, until: at + onMs };
  });
  const lastEnd = flashes.at(-1)?.until ?? speed.leadInMs;
  return { flashes, totalMs: lastEnd + speed.gapMs };
}

/** Most flash onsets that fall inside any one-second window. */
export function maxFlashesInAnySecond(flashes: readonly Flash[]): number {
  let most = 0;
  for (const f of flashes) {
    const inWindow = flashes.filter((g) => g.at >= f.at && g.at < f.at + 1000).length;
    most = Math.max(most, inWindow);
  }
  return most;
}
