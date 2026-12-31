import { Flag, Lightbulb } from 'lucide-react';
import { Button } from '@/components/Button';
import { ReadAloudButton } from '@/components/ReadAloudButton';
import { FeedbackPanel } from '@/components/quiz/FeedbackPanel';
import { TypedAnswer } from '@/components/quiz/TypedAnswer';
import { isCorrect } from '@/core/questions/engine';
import type { GameViewProps } from '@/core/types';
import { useReadAloud } from '@/platform/speech/useReadAloud';
import { answerOf, type WordAction, type WordState } from './engine';
import { LetterTiles } from './LetterTiles';

/** One word per turn: scrambled tiles, typed answer, hints (first letter, then clue), give up. */
export function WordView({
  state,
  players,
  currentPlayerId,
  dispatch,
}: GameViewProps<WordState, WordAction>) {
  const player = players.find((p) => p.id === currentPlayerId);
  const cur = state.current;
  const word = cur ? answerOf(cur.question) : '';
  const answered = cur?.answer !== null && cur?.answer !== undefined;
  const spoken = cur
    ? `Unscramble these letters: ${[...cur.question.prompt.toUpperCase()].join(', ')}. Category: ${cur.question.category}.`
    : '';
  const readAloud = useReadAloud(spoken, !!cur && !answered);
  if (!player || !cur) return null;
  const { question, hintsUsed } = cur;
  const hints = question.hints ?? [];
  const shownHints = hints.slice(0, hintsUsed);
  const last = state.asked + 1 >= state.totalQuestions;
  const act = (action: WordAction) => dispatch(player.id, action);
  return (
    <div className="flex flex-col gap-2">
      <p className="font-bold text-slate-600">
        Word {state.asked + 1} of {state.totalQuestions} · {player.name}&apos;s turn
      </p>
      <article
        key={question.id + state.asked}
        aria-label="Word puzzle"
        className="flex flex-col gap-4"
      >
        <h2 className="text-xl font-bold sm:text-2xl">Unscramble the letters</h2>
        <p className="font-bold text-muted">
          Category: {question.category} · {word.length} letters
        </p>
        <LetterTiles letters={question.prompt} />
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
        {!answered && (
          <>
            <TypedAnswer label="Type the word" onSubmit={(text) => act({ type: 'text', text })} />
            <div className="flex flex-wrap gap-3">
              {hints.length > hintsUsed && (
                <Button variant="secondary" onClick={() => act({ type: 'hint' })}>
                  <Lightbulb aria-hidden /> Hint (−5 points)
                </Button>
              )}
              <Button variant="secondary" onClick={() => act({ type: 'giveUp' })}>
                <Flag aria-hidden /> Give up
              </Button>
            </div>
          </>
        )}
        {answered && (
          <FeedbackPanel
            correct={isCorrect(question, cur.answer!)}
            correctLabel={word.toUpperCase()}
            explanation={question.explanation}
            points={cur.points}
            playerName={player.name}
            nextLabel={last ? 'See results' : 'Next player'}
            onNext={() => act({ type: 'next' })}
          />
        )}
      </article>
    </div>
  );
}
