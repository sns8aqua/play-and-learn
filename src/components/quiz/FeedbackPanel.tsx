import { useEffect, useRef } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/Button';
import { useReduceMotion } from '@/platform/motion/useMotion';
import { useSound } from '@/platform/sound/useSound';

interface Props {
  correct: boolean;
  correctLabel: string;
  explanation: string;
  points: number;
  playerName: string;
  nextLabel: string;
  onNext: () => void;
}

/** Shown after every answer: verdict, correct answer, explanation, points. */
export function FeedbackPanel({
  correct,
  correctLabel,
  explanation,
  points,
  playerName,
  nextLabel,
  onNext,
}: Props) {
  const { play } = useSound();
  const reduce = useReduceMotion();
  const panel = useRef<HTMLElement>(null);
  // Mounts once per answered question; the answer click is the user gesture.
  useEffect(() => {
    play(correct ? 'correct' : 'incorrect');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play once per mount, not when volume changes
  }, []);
  // On a phone the verdict and the Next button land below the answers: bring them into view.
  useEffect(() => {
    panel.current?.scrollIntoView?.({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per answered question
  }, []);
  const Icon = correct ? CheckCircle2 : XCircle;
  return (
    <section
      ref={panel}
      aria-label="Answer feedback"
      aria-live="polite"
      className={`flex flex-col gap-2 rounded-2xl p-3 sm:gap-3 sm:p-4 ${correct ? 'bg-green-50 ring-2 ring-green-600' : 'bg-amber-50 ring-2 ring-amber-500'}`}
    >
      <h3 className="flex items-center gap-2 text-xl font-bold sm:text-2xl">
        <Icon aria-hidden className={correct ? 'text-green-700' : 'text-amber-700'} />
        {correct ? 'Correct!' : 'Not quite'}
      </h3>
      {!correct && (
        <p className="text-lg">
          The answer is <strong>{correctLabel}</strong>.
        </p>
      )}
      <p className="text-lg">{explanation}</p>
      <p className="font-bold">
        {correct ? `${playerName} earns ${points} points` : `${playerName} earns 0 points`}
      </p>
      <Button onClick={onNext} className="self-start">
        {nextLabel}
      </Button>
    </section>
  );
}
