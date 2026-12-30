import { useEffect, useRef, useState } from 'react';
import { Timer } from 'lucide-react';
import { timerAnnouncement } from './timerAnnouncement';

interface Props {
  seconds: number;
  /** Changing the key restarts the countdown. */
  resetKey: string | number;
  paused?: boolean;
  onExpire: () => void;
  /**
   * Seconds left at which screen readers hear a polite update. The count itself is never
   * announced every second; "Time is up" is always announced.
   */
  announceAt?: readonly number[];
}

const DEFAULT_MARKS: readonly number[] = [30, 10];
/** From here the timer turns amber (a steady colour change, no flashing). */
const LOW_SECONDS = 10;

function Countdown({
  seconds,
  paused,
  onExpire,
  announceAt = DEFAULT_MARKS,
}: Omit<Props, 'resetKey'>) {
  const [left, setLeft] = useState(seconds);
  const expire = useRef(onExpire);
  const fired = useRef(false);
  useEffect(() => {
    expire.current = onExpire;
  });
  useEffect(() => {
    if (paused) return;
    if (left <= 0) {
      // Once per countdown, even if the parent re-renders with a new callback.
      if (!fired.current) {
        fired.current = true;
        expire.current();
      }
      return;
    }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left, paused]);
  const low = left <= LOW_SECONDS;
  return (
    <div className="flex flex-col gap-1">
      {/* Focusable so keyboard and screen-reader users can check the time on demand. */}
      <p
        role="timer"
        tabIndex={0}
        aria-label={`${left} seconds left${paused ? ', paused' : ''}`}
        className={`inline-flex items-center gap-2 self-start rounded-2xl px-3 py-1 font-display text-xl font-bold ${low ? 'bg-amber-100 text-amber-900 ring-2 ring-amber-500' : ''}`}
      >
        <Timer aria-hidden /> {left}s
      </p>
      <div aria-hidden="true" className="h-2 w-40 overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${low ? 'bg-amber-500' : 'bg-brand-600'}`}
          style={{ width: `${(Math.max(0, left) / seconds) * 100}%` }}
        />
      </div>
      <p className="sr-only" aria-live="polite">
        {timerAnnouncement(left, seconds, announceAt)}
      </p>
    </div>
  );
}

/** Optional countdown (Math Sprint). Stops while `paused`; calls `onExpire` once at zero. */
export function GameTimer({ resetKey, ...rest }: Props) {
  return <Countdown key={resetKey} {...rest} />;
}
