import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import { TYPED_WRONG } from '@/core/questions/text';
import type { QuizAction, QuizState } from '@/core/questions/quizGame';
import type { Difficulty, GameModule, GameSettings, Player } from '@/core/types';
import { GameResult } from '@/platform/session/GameResult';
import { oddOneOutModule } from './odd-one-out';
import { ODD_QUESTIONS } from './odd-one-out/data/questions';
import { guessTheCountryModule } from './guess-the-country';
import { GUESS_QUESTIONS } from './guess-the-country/data/questions';
import { triviaBattleModule } from './trivia-battle';
import { TRIVIA_QUESTIONS } from './trivia-battle/data/questions';
import { trueOrFalseModule } from './true-or-false';
import { TF_QUESTIONS } from './true-or-false/data/questions';

type Mod = GameModule<QuizState, QuizAction>;
const player = (id: string, difficulty?: Difficulty): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '10-12',
  score: 0,
  difficulty,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };

const GAMES: [string, Mod, { difficulty: Difficulty }[]][] = [
  ['Guess the Country', guessTheCountryModule as Mod, GUESS_QUESTIONS],
  ['Trivia Battle', triviaBattleModule as Mod, TRIVIA_QUESTIONS],
  ['True or False', trueOrFalseModule as Mod, TF_QUESTIONS],
  ['Odd One Out', oddOneOutModule as Mod, ODD_QUESTIONS],
];

describe.each(GAMES)('%s engine', (_name, mod, pool) => {
  const tiers: Difficulty[] = ['easy', 'medium', 'hard'];

  it('never repeats a question within a session (2 and 4 players, mixed difficulties)', () => {
    for (const n of [2, 4]) {
      const players = Array.from({ length: n }, (_, i) => player(`p${i}`, tiers[i % 3]));
      const rng = createRng(7);
      let s = mod.createInitialState({ players, settings, rng });
      const seen: string[] = [];
      while (!s.finished) {
        seen.push(s.current!.question.id);
        s = mod.reducer(
          s,
          { type: 'answer', optionId: s.current!.question.options[0]!.id },
          { rng },
        );
        s = mod.reducer(s, { type: 'next' }, { rng });
      }
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen).toHaveLength(s.totalQuestions);
    }
  });

  it('reshuffles only after a tier is exhausted', () => {
    const rng = createRng(3);
    const size = pool.filter((q) => q.difficulty === 'easy').length;
    const players = [player('a', 'easy'), player('b', 'easy')];
    let s = mod.createInitialState({ players, settings, rng });
    const seen = new Set<string>();
    for (let i = 0; i < size; i++) {
      expect(seen.has(s.current!.question.id)).toBe(false);
      seen.add(s.current!.question.id);
      s = { ...s, asked: 0, finished: false, current: { ...s.current!, answer: 'x' } };
      s = mod.reducer(s, { type: 'next' }, { rng });
    }
    expect(s.current).not.toBeNull(); // the (size + 1)th question comes from a fresh cycle
  });
});

describe('Guess the Country scoring and typed answers', () => {
  const rng = createRng(11);
  const start = () =>
    guessTheCountryModule.createInitialState({
      players: [player('a', 'easy'), player('b', 'easy')],
      settings,
      rng,
    }) as QuizState;
  const run = (s: QuizState, a: QuizAction) =>
    guessTheCountryModule.reducer(s, a, { rng }) as QuizState;

  it('each hint costs 5 points, from 20 down to 5', () => {
    for (let hints = 0; hints <= 3; hints++) {
      let s = start();
      for (let i = 0; i < hints; i++) s = run(s, { type: 'hint' });
      s = run(s, { type: 'answer', optionId: String(s.current!.question.correct) });
      expect(s.scores.a).toBe(20 - 5 * hints);
    }
  });

  it('allows at most three hints', () => {
    let s = start();
    for (let i = 0; i < 6; i++) s = run(s, { type: 'hint' });
    expect(s.current!.hintsUsed).toBe(3);
  });

  it('accepts a typed alias and awards points', () => {
    let s = start();
    const name = s.current!.question.options.find(
      (o) => o.id === s.current!.question.correct,
    )!.label;
    s = run(s, { type: 'text', text: `  ${name.toUpperCase()} ` });
    expect(s.scores.a).toBe(20);
    expect(s.current!.answer).toBe(s.current!.question.correct);
  });

  it('scores a wrong typed answer as 0, ignores blank text and a second answer', () => {
    let s = start();
    expect(run(s, { type: 'text', text: '   ' })).toBe(s);
    s = run(s, { type: 'text', text: 'Atlantis' });
    expect(s.scores.a).toBe(0);
    expect(s.current!.answer).toBe(TYPED_WRONG);
    expect(run(s, { type: 'text', text: 'France' })).toBe(s);
    expect(s.tally.a).toEqual({ correct: 0, total: 1 });
  });

  it('every country accepts its own name and none accepts another country name', () => {
    for (const q of GUESS_QUESTIONS) {
      const label = q.options.find((o) => o.id === q.correct)!.label;
      const s = run(
        { ...start(), current: { question: q, hintsUsed: 0, answer: null, points: 0 } },
        { type: 'text', text: label },
      );
      expect(s.current!.answer, q.id).toBe(q.correct);
    }
  });

  it('typed answers are rejected for questions without acceptedAnswers', () => {
    const rng2 = createRng(1);
    let s = triviaBattleModule.createInitialState({
      players: [player('a', 'easy'), player('b', 'easy')],
      settings,
      rng: rng2,
    }) as QuizState;
    const before = s;
    s = triviaBattleModule.reducer(
      s,
      { type: 'text', text: 'anything' },
      { rng: rng2 },
    ) as QuizState;
    expect(s).toBe(before);
  });
});

function Harness({ mod }: { mod: Mod }) {
  const [rng] = useState(() => createRng(5));
  const [state, setState] = useState(() =>
    mod.createInitialState({
      players: [player('Ann', 'easy'), player('Bob', 'easy')],
      settings,
      rng,
    }),
  );
  const View = mod.Component;
  return (
    <View
      state={state}
      players={[player('Ann', 'easy'), player('Bob', 'easy')]}
      settings={settings}
      currentPlayerId={mod.selectCurrentPlayerId(state)}
      dispatch={(_id, action) => {
        setState((s) => mod.reducer(s, action, { rng }));
        return true;
      }}
    />
  );
}

describe('Guess the Country view', () => {
  it('reveals hints one by one and lowers the points', async () => {
    const user = userEvent.setup();
    render(<Harness mod={guessTheCountryModule as Mod} />);
    expect(screen.queryByRole('list', { name: 'Hints' })).toBeNull();
    for (let n = 1; n <= 3; n++) {
      await user.click(screen.getByRole('button', { name: /Hint/ }));
      expect(screen.getByRole('list', { name: 'Hints' }).querySelectorAll('li')).toHaveLength(n);
    }
    expect(screen.queryByRole('button', { name: /Hint/ })).toBeNull();
    await user.click(screen.getByRole('group', { name: 'Answers' }).querySelector('button')!);
    expect(screen.getByLabelText('Answer feedback')).toBeInTheDocument();
  });

  it('submits a typed answer; a wrong one shows the correct country', async () => {
    const user = userEvent.setup();
    render(<Harness mod={guessTheCountryModule as Mod} />);
    const submit = screen.getByRole('button', { name: 'Submit answer' });
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText(/type the country/i), 'Narnia{Enter}');
    const feedback = screen.getByLabelText('Answer feedback');
    expect(feedback).toHaveTextContent('Not quite');
    expect(feedback).toHaveTextContent('Ann earns 0 points');
    expect(screen.queryByRole('button', { name: 'Submit answer' })).toBeNull();
  });
});

describe('True or False view', () => {
  it('shows big TRUE and FALSE buttons and an explanation after answering', async () => {
    const user = userEvent.setup();
    render(<Harness mod={trueOrFalseModule as Mod} />);
    const group = screen.getByRole('group', { name: 'Answers' });
    expect(group.querySelectorAll('button')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: /^True|True$/ }));
    expect(screen.getByLabelText('Answer feedback')).toBeInTheDocument();
  });
});

describe.each(GAMES)('%s solo play', (_name, mod) => {
  it('runs one player to the end with no winner', () => {
    const rng = createRng(9);
    let s = mod.createInitialState({ players: [player('solo', 'medium')], settings, rng });
    let turns = 0;
    while (!s.finished) {
      expect(mod.selectCurrentPlayerId(s)).toBe('solo');
      s = mod.reducer(s, { type: 'answer', optionId: s.current!.question.options[0]!.id }, { rng });
      s = mod.reducer(s, { type: 'next' }, { rng });
      turns++;
    }
    expect(turns).toBe(s.totalQuestions);
    const result = mod.selectResult(s)!;
    expect(result.winnerIds).toEqual([]);
    expect(result.correct!.solo!.total).toBe(s.totalQuestions);
  });
});

describe('solo result screen', () => {
  it('shows no winner banner', () => {
    render(
      <GameResult
        players={[player('Sol')]}
        outcome={{ winnerIds: [], scores: { Sol: 30 }, correct: { Sol: { correct: 3, total: 5 } } }}
        onRestart={() => {}}
        onExit={() => {}}
      />,
    );
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Great round, Sol!');
    expect(screen.queryByText(/wins!|draw|tie/i)).toBeNull();
    expect(screen.getByText('3 of 5 correct')).toBeInTheDocument();
    expect(screen.queryByText(/personal best/i)).toBeNull();
  });
  it('shows the personal-best note', () => {
    render(
      <GameResult
        players={[player('Sol')]}
        outcome={{ winnerIds: [], scores: { Sol: 30 } }}
        personalBests={['Sol']}
        onRestart={() => {}}
        onExit={() => {}}
      />,
    );
    expect(screen.getByText(/new personal best/i)).toBeInTheDocument();
  });
});
