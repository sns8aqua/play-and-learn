import { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'framer-motion';
import { Dices } from 'lucide-react';
import { useReduceMotion } from '@/platform/motion/useMotion';
import { useSound } from '@/platform/sound/useSound';
import { Button } from './Button';

/** How long the die tumbles before it shows its result. */
export const ROLL_MS = 900;

/** Pip positions on a 3x3 grid (0-8, row-major) for each face. */
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const SIZE = 80;
const HALF = SIZE / 2;

/** Where each face sits on the cube (opposite faces add up to 7), and the cube turn that shows it. */
const FACES: Record<number, { place: string; showX: number; showY: number }> = {
  1: { place: '', showX: 0, showY: 0 },
  6: { place: 'rotateY(180deg)', showX: 0, showY: -180 },
  2: { place: 'rotateY(90deg)', showX: 0, showY: -90 },
  5: { place: 'rotateY(-90deg)', showX: 0, showY: 90 },
  3: { place: 'rotateX(90deg)', showX: -90, showY: 0 },
  4: { place: 'rotateX(-90deg)', showX: 90, showY: 0 },
};

function Pips({ face }: { face: number }) {
  const pips = PIPS[face] ?? [];
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`m-auto size-3.5 rounded-full ${pips.includes(i) ? 'bg-slate-800' : ''}`}
        />
      ))}
    </>
  );
}

interface Props {
  /** Face showing, 1-6, or null before the first roll. */
  value: number | null;
  disabled?: boolean;
  onRoll: () => void;
  /** Called with true when the tumble starts and false when the die has landed. */
  onRollingChange?: (rolling: boolean) => void;
  /** Button text. */
  label?: string;
}

/**
 * A 3D six-sided die that tumbles and lands on `value`, with a roll button.
 * The result is also announced as text for screen readers.
 */
export function Dice({ value, disabled, onRoll, onRollingChange, label = 'Roll dice' }: Props) {
  const { play } = useSound();
  const reduce = useReduceMotion();
  const hop = useAnimationControls();
  const [rolls, setRolls] = useState(0);
  const [rolling, setRolling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = useRef(onRollingChange);
  useEffect(() => {
    notify.current = onRollingChange;
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const face = FACES[value ?? 1] ?? FACES[1]!;
  // Every roll adds whole turns, so the die always spins forward and lands flat on the right face.
  const spin = rolls * 720;
  const rest = value === null ? { x: -22, y: -28 } : { x: 0, y: 0 };

  const handleRoll = () => {
    play('dice');
    setRolls((n) => n + 1);
    onRoll();
    if (reduce) return;
    setRolling(true);
    notify.current?.(true);
    void hop.start({
      y: [0, -36, 0, -12, 0, -4, 0],
      transition: { duration: ROLL_MS / 1000, ease: 'easeOut' },
    });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setRolling(false);
      notify.current?.(false);
    }, ROLL_MS);
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div
        role="img"
        aria-label={
          rolling ? 'Dice rolling' : value ? `Dice shows ${value}` : 'Dice not rolled yet'
        }
        className="shrink-0 p-2"
        style={{
          width: SIZE + 16,
          height: SIZE + 16,
          perspective: 500,
          WebkitPerspective: 500,
        }}
      >
        <motion.div
          animate={hop}
          style={{ transformStyle: 'preserve-3d', WebkitTransformStyle: 'preserve-3d' }}
        >
          <motion.div
            data-testid="die"
            initial={false}
            animate={{ rotateX: face.showX + rest.x + spin, rotateY: face.showY + rest.y + spin }}
            transition={
              reduce ? { duration: 0 } : { duration: ROLL_MS / 1000, ease: [0.2, 0.7, 0.3, 1] }
            }
            style={{
              width: SIZE,
              height: SIZE,
              transformStyle: 'preserve-3d',
              WebkitTransformStyle: 'preserve-3d',
              willChange: rolling ? 'transform' : 'auto',
              position: 'relative',
            }}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                aria-hidden
                className="absolute inset-0 grid grid-cols-3 grid-rows-3 gap-1 rounded-2xl bg-white p-2 ring-2 ring-slate-300"
                style={{
                  transform: `${FACES[n]!.place} translateZ(${HALF}px)`,
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                }}
              >
                <Pips face={n} />
              </div>
            ))}
          </motion.div>
        </motion.div>
      </div>
      <Button silent disabled={disabled} onClick={handleRoll}>
        <Dices aria-hidden /> {label}
      </Button>
    </div>
  );
}
