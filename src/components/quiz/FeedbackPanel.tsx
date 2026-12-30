import { useEffect } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/Button';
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
  // Mounts once per answered question; the answer click is the user gesture.
  useEffect(() => {
    play(correct ? 'correct' : 'incorrect');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play once per mount, not when volume changes
  }, []);
  const Icon = correct ? CheckCircle2 : XCircle;
  return (
    <section
      aria-label="Answer feedback"
      aria-live="polite"
      className={`flex flex-col gap-3 rounded-2xl p-4 ${correct ? 'bg-green-50 ring-2 ring-green-600' : 'bg-amber-50 ring-2 ring-amber-500'}`}
    >
      <h3 className="flex items-center gap-2 text-2xl font-bold">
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
