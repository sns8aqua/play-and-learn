import { Dices } from 'lucide-react';
import { useSound } from '@/platform/sound/useSound';
import { Button } from './Button';

/** Pip positions on a 3x3 grid (0-8, row-major) for each face. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

interface Props {
  /** Face showing, 1-6, or null before the first roll. */
  value: number | null;
  disabled?: boolean;
  onRoll: () => void;
  /** Button text. */
  label?: string;
}

/** A six-sided die with a roll button. The value is also announced as text for screen readers. */
export function Dice({ value, disabled, onRoll, label = 'Roll dice' }: Props) {
  const { play } = useSound();
  const pips = value ? (PIPS[value] ?? []) : [];
  return (
    <div className="flex items-center gap-4">
      <div
        role="img"
        aria-label={value ? `Dice shows ${value}` : 'Dice not rolled yet'}
        className="grid size-20 shrink-0 grid-cols-3 grid-rows-3 gap-1 rounded-2xl bg-white p-2 shadow-card ring-2 ring-slate-300"
      >
        {Array.from({ length: 9 }, (_, i) => (
          <span
            key={i}
            className={`m-auto size-3.5 rounded-full ${pips.includes(i) ? 'bg-slate-800' : ''}`}
          />
        ))}
      </div>
      <Button
        silent
        disabled={disabled}
        onClick={() => {
          play('dice');
          onRoll();
        }}
      >
        <Dices aria-hidden /> {label}
      </Button>
    </div>
  );
}
