import { Play } from 'lucide-react';
import { Button } from '@/components/Button';
import type { Player } from '@/core/types';

const LEVEL: Record<string, string> = {
  easy: 'Adding and taking away',
  medium: 'Times tables and sharing',
  hard: 'Mixed and two-step sums',
};

interface Props {
  player: Player;
  seconds: number;
  difficulty: string;
  /** The player who just finished and how many they got right. */
  previous: { name: string; correct: number } | null;
  onStart: () => void;
}

/** Hand-over screen before each round: the timer only starts when this player presses Start. */
export function RoundIntro({ player, seconds, difficulty, previous, onStart }: Props) {
  return (
    <section aria-label="Next round" className="flex flex-col items-start gap-4">
      {previous && (
        <p
          role="status"
          className="rounded-2xl bg-green-50 px-4 py-2 text-lg font-bold ring-2 ring-green-600"
        >
          Time is up! {previous.name} got {previous.correct} correct.
        </p>
      )}
      <h2 className="text-3xl font-bold">{player.name}, get ready!</h2>
      <p className="text-lg">
        You have <strong>{seconds} seconds</strong>. Answer as many sums as you can. Wrong answers
        cost nothing, and you can skip a sum.
      </p>
      <p className="font-bold text-muted">Level: {LEVEL[difficulty] ?? difficulty}</p>
      <Button onClick={onStart} autoFocus>
        <Play aria-hidden /> Start {player.name}&apos;s round
      </Button>
    </section>
  );
}
