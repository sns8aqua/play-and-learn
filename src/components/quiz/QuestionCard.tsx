import type { ReactNode } from 'react';
import { Lightbulb } from 'lucide-react';
import { Button } from '@/components/Button';
import { ReadAloudButton } from '@/components/ReadAloudButton';
import { useReadAloud } from '@/platform/speech/useReadAloud';
import { isCorrect, pointsFor } from '@/core/questions/engine';
import type { Question } from '@/core/questions/types';
import { AnswerOption, type OptionState } from './AnswerOption';
import { FeedbackPanel } from './FeedbackPanel';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface Props {
  question: Question;
  playerName: string;
  hintsUsed: number;
  /** Chosen option id once answered; null while the question is open. */
  answer: string | null;
  nextLabel?: string;
  /** Resolves `question.image` to something visible (e.g. a flag). */
  renderImage?: (image: string) => ReactNode;
  /** Extra controls shown under the options while the question is open (e.g. a typed-answer box). */
  answerSlot?: ReactNode;
  onAnswer: (optionId: string) => void;
  onHint: () => void;
  onNext: () => void;
}

/** Renders mcq / tf / picture / clue questions. Other types are not renderable yet. */
export function QuestionCard({
  question,
  playerName,
  hintsUsed,
  answer,
  nextLabel = 'Next',
  renderImage,
  answerSlot,
  onAnswer,
  onHint,
  onNext,
}: Props) {
  const answered = answer !== null;
  const hints = question.hints ?? [];
  const shownHints = hints.slice(0, hintsUsed);
  const correctIds = Array.isArray(question.correct) ? question.correct : [question.correct];
  const stateOf = (id: string): OptionState => {
    if (!answered) return 'idle';
    if (correctIds.includes(id)) return 'correct';
    return id === answer ? 'wrong' : 'dimmed';
  };
  const spoken = [
    question.prompt,
    ...shownHints,
    ...question.options.map((o, i) => `${LETTERS[i] ?? ''}. ${o.label}`),
  ].join('. ');
  // Reads the question once when it appears; hints are included when the player asks to listen again.
  const readAloud = useReadAloud(spoken, !answered);
  const ok = answered && isCorrect(question, answer);
  return (
    <article aria-label="Question" className="flex flex-col gap-2 sm:gap-4">
      {question.image && renderImage && (
        <div className="flex justify-center">{renderImage(question.image)}</div>
      )}
      <h2 className="text-xl leading-snug font-bold sm:text-2xl">{question.prompt}</h2>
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
      <div role="group" aria-label="Answers" className="grid gap-2 sm:grid-cols-2 sm:gap-3">
        {question.options.map((o, i) => (
          <AnswerOption
            key={o.id}
            letter={LETTERS[i] ?? '?'}
            label={o.label}
            state={stateOf(o.id)}
            disabled={answered}
            onSelect={() => onAnswer(o.id)}
          />
        ))}
      </div>
      {!answered && answerSlot}
      {!answered && hints.length > hintsUsed && (
        <Button variant="secondary" className="self-start" onClick={onHint}>
          <Lightbulb aria-hidden /> Hint (−5 points)
        </Button>
      )}
      {answered && (
        <FeedbackPanel
          correct={ok}
          correctLabel={question.options.find((o) => correctIds.includes(o.id))?.label ?? ''}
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
