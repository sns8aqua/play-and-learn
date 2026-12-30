import { Lightbulb } from 'lucide-react';
import { Button } from '@/components/Button';
import { ReadAloudButton } from '@/components/ReadAloudButton';
import { FeedbackPanel } from '@/components/quiz/FeedbackPanel';
import { TypedAnswer } from '@/components/quiz/TypedAnswer';
import { isCorrect, pointsFor } from '@/core/questions/engine';
import type { Question } from '@/core/questions/types';
import { useReadAloud } from '@/platform/speech/useReadAloud';

interface Props {
  question: Question;
  playerName: string;
  hintsUsed: number;
  /** Recorded answer once submitted; null while open. */
  answer: string | null;
  nextLabel: string;
  onText: (text: string) => void;
  onHint: () => void;
  onNext: () => void;
}

/** Hard Capital Cities question: no options, the player types the capital (hints still allowed). */
export function TypedCapitalCard({
  question,
  playerName,
  hintsUsed,
  answer,
  nextLabel,
  onText,
  onHint,
  onNext,
}: Props) {
  const answered = answer !== null;
  const hints = question.hints ?? [];
  const shownHints = hints.slice(0, hintsUsed);
  const readAloud = useReadAloud([question.prompt, ...shownHints].join('. '), !answered);
  const ok = answered && isCorrect(question, answer);
  const correctLabel = question.options.find((o) => o.id === question.correct)?.label ?? '';
  return (
    <article aria-label="Question" className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold">{question.prompt}</h2>
      {readAloud.available && <ReadAloudButton onRead={readAloud.read} />}
      {shownHints.length > 0 && (
        <ul aria-label="Hints" className="flex flex-col gap-1 rounded-2xl bg-sky-50 p-3">
          {shownHints.map((h) => (
            <li key={h} className="flex items-center gap-2">
              <Lightbulb aria-hidden size={18} /> {h}
            </li>
          ))}
        </ul>
      )}
      {!answered && <TypedAnswer label="Type the capital" onSubmit={onText} />}
      {!answered && hints.length > hintsUsed && (
        <Button variant="secondary" className="self-start" onClick={onHint}>
          <Lightbulb aria-hidden /> Hint (−5 points)
        </Button>
      )}
      {answered && (
        <FeedbackPanel
          correct={ok}
          correctLabel={correctLabel}
          explanation={question.explanation}
          points={pointsFor(question, ok, hintsUsed)}
          playerName={playerName}
          nextLabel={nextLabel}
          onNext={onNext}
        />
      )}
    </article>
  );
}
