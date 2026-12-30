import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';

interface Props {
  seconds: number;
  /** Changing the key restarts the countdown. */
  resetKey: string | number;
  paused?: boolean;
  onExpire: () => void;
}

function Countdown({ seconds, paused, onExpire }: Omit<Props, 'resetKey'>) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (paused) return;
    if (left <= 0) {
      onExpire();
      return;
    }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left, paused, onExpire]);
  return (
    <p className="inline-flex items-center gap-2 font-display text-xl font-bold" role="timer">
      <Timer aria-hidden /> {left}s
    </p>
  );
}

/** Optional countdown. Games opt in; the quiz games here do not use it by default. */
export function GameTimer({ resetKey, ...rest }: Props) {
  return <Countdown key={resetKey} {...rest} />;
}
