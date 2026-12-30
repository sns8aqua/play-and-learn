import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import type { QuizState } from '@/core/questions/quizGame';
import { validateQuestions } from '@/core/questions/validate';
import type { GameSettings, Player } from '@/core/types';
import { BANK_CONFIGS } from '../content/banks';
import { oddOneOutModule } from '.';
import { ODD_QUESTIONS } from './data/questions';

const player = (id: string, difficulty?: Player['difficulty']): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '10-12',
  score: 0,
  difficulty,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };
const rules = BANK_CONFIGS.find((b) => b.id === 'odd-one-out')!.rules;

describe('Odd One Out content', () => {
  it('passes the bank validator (>= 30 sets per difficulty, categories covered)', () => {
    expect(validateQuestions(ODD_QUESTIONS, rules)).toEqual([]);
    for (const d of ['easy', 'medium', 'hard']) {
      expect(ODD_QUESTIONS.filter((q) => q.difficulty === d).length).toBeGreaterThanOrEqual(30);
    }
  });

  it('every set has 4+ distinct items, one odd item and an explanation', () => {
    for (const q of ODD_QUESTIONS) {
      expect(q.options.length, q.id).toBeGreaterThanOrEqual(4);
      expect(new Set(q.options.map((o) => o.label.toLowerCase())).size, q.id).toBe(
        q.options.length,
      );
      expect(
        q.options.some((o) => o.id === q.correct),
        q.id,
      ).toBe(true);
      expect(q.explanation.length, q.id).toBeGreaterThan(10);
      expect(q.prompt).toBe('Which one does not belong?');
    }
  });

  it('no two sets contain the same items', () => {
    const keys = ODD_QUESTIONS.map((q) =>
      q.options
        .map((o) => o.label.toLowerCase())
        .sort()
        .join('|'),
    );
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('Odd One Out engine', () => {
  it('never repeats a set within a session and scores a correct pick', () => {
    const rng = createRng(4);
    const players = [player('a', 'easy'), player('b', 'medium'), player('c', 'hard')];
    let s = oddOneOutModule.createInitialState({ players, settings, rng }) as QuizState;
    const seen: string[] = [];
    while (!s.finished) {
      seen.push(s.current!.question.id);
      s = oddOneOutModule.reducer(
        s,
        { type: 'answer', optionId: String(s.current!.question.correct) },
        { rng },
      );
      s = oddOneOutModule.reducer(s, { type: 'next' }, { rng });
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect(Object.values(s.scores).every((n) => n > 0)).toBe(true);
  });

  it('follows each player difficulty', () => {
    const rng = createRng(2);
    const s = oddOneOutModule.createInitialState({
      players: [player('a', 'hard'), player('b', 'easy')],
      settings,
      rng,
    }) as QuizState;
    expect(s.current!.question.difficulty).toBe('hard');
  });
});

function Harness() {
  const [rng] = useState(() => createRng(9));
  const players = [player('Ann', 'easy'), player('Bob', 'easy')];
  const [state, setState] = useState(() =>
    oddOneOutModule.createInitialState({ players, settings, rng }),
  );
  const View = oddOneOutModule.Component;
  return (
    <View
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={oddOneOutModule.selectCurrentPlayerId(state)}
      dispatch={(_id, action) => {
        setState((s: QuizState) => oddOneOutModule.reducer(s, action, { rng }));
        return true;
      }}
    />
  );
}

describe('Odd One Out view', () => {
  it('shows the items, then names the odd one with its explanation', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByText('Which one does not belong?')).toBeInTheDocument();
    const answers = screen.getByRole('group', { name: 'Answers' }).querySelectorAll('button');
    expect(answers.length).toBeGreaterThanOrEqual(4);
    await user.click(answers[0]!);
    const feedback = screen.getByLabelText('Answer feedback');
    expect(feedback).toHaveTextContent(/Correct!|Not quite/);
    expect(feedback.textContent!.length).toBeGreaterThan(30); // includes the explanation
  });
});
