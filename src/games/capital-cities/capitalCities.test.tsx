import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import { matchesTypedAnswer, TYPED_WRONG } from '@/core/questions/text';
import type { QuizState } from '@/core/questions/quizGame';
import type { Question } from '@/core/questions/types';
import { validateQuestions } from '@/core/questions/validate';
import type { Difficulty, GameSettings, Player } from '@/core/types';
import { BANK_CONFIGS } from '../content/banks';
import { capitalAnswers, capitalOptions, saintVariants } from '../content/capitalBuild';
import { CAPITAL_ENTRIES } from '../content/capitalCities';
import { COUNTRIES } from '../content/flag';
import { capitalCitiesModule } from '.';
import { CAPITAL_CITIES, CAPITAL_QUESTIONS } from './data/questions';
import { isTypedQuestion } from './engine';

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
const rules = BANK_CONFIGS.find((b) => b.id === 'capital-cities')!.rules;
const capitalOf = (q: Question) => q.options.find((o) => o.id === q.correct)!.label;
const stripAccents = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');

describe('Capital Cities content', () => {
  it('passes the bank validator with 30+ capitals per difficulty', () => {
    expect(validateQuestions(CAPITAL_QUESTIONS, rules)).toEqual([]);
    for (const d of ['easy', 'medium', 'hard'] as const) {
      expect(CAPITAL_QUESTIONS.filter((q) => q.difficulty === d).length).toBeGreaterThanOrEqual(30);
    }
  });

  it('uses only flag-bank countries, one item each, with unique capitals', () => {
    const codes = new Set(COUNTRIES.map((c) => c.code));
    expect(CAPITAL_CITIES.every((c) => codes.has(c.code))).toBe(true);
    expect(new Set(CAPITAL_CITIES.map((c) => c.code)).size).toBe(CAPITAL_CITIES.length);
    expect(new Set(CAPITAL_CITIES.map((c) => c.capital)).size).toBe(CAPITAL_CITIES.length);
    for (const q of CAPITAL_QUESTIONS) expect(q.id).toBe(`capital-${String(q.correct)}`);
  });

  it('leaves out contested or multi-capital countries instead of picking a side', () => {
    const left = ['kz', 'il', 'za', 'bo', 'lk', 'sg'];
    for (const code of left) expect(CAPITAL_CITIES.some((c) => c.code === code), code).toBe(false);
  });

  it('every item is a draft with a source; capitals that changed or may move are volatile', () => {
    for (const e of CAPITAL_ENTRIES) {
      expect(e.review.status, e.question.id).toBe('draft');
      expect(e.review.source.length, e.question.id).toBeGreaterThan(10);
      if (e.volatile) expect(e.recheckBy, e.question.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const volatile = CAPITAL_ENTRIES.filter((e) => e.volatile).map((e) => e.question.id);
    expect(volatile).toEqual(expect.arrayContaining(['capital-mm', 'capital-id', 'capital-eg']));
  });

  it('every question has an explanation naming the capital and a first-letter hint', () => {
    for (const q of CAPITAL_QUESTIONS) {
      expect(q.explanation).toContain(capitalOf(q));
      expect(q.hints).toEqual([`It starts with "${capitalOf(q)[0]}".`]);
    }
  });
});

describe('Capital Cities distractors', () => {
  it('3 other capitals; easy from other continents, hard from the same continent', () => {
    const rng = createRng(5);
    for (const city of CAPITAL_CITIES) {
      const options = capitalOptions(CAPITAL_CITIES, city, rng);
      expect(options).toHaveLength(4);
      expect(options.filter((o) => o.id === city.code)).toHaveLength(1);
      expect(options.find((o) => o.id === city.code)!.label).toBe(city.capital);
      const others = options
        .filter((o) => o.id !== city.code)
        .map((o) => CAPITAL_CITIES.find((c) => c.code === o.id)!);
      expect(others.every((c) => c.capital === options.find((o) => o.id === c.code)!.label)).toBe(true);
      const same = others.filter((c) => c.country.continent === city.country.continent).length;
      if (city.country.tier === 'easy') expect(same, city.code).toBe(0);
      if (city.country.tier === 'hard') {
        const available =
          CAPITAL_CITIES.filter((c) => c.country.continent === city.country.continent).length - 1;
        expect(same, city.code).toBe(Math.min(3, available));
      }
    }
  });
});

describe('Capital Cities typed answers', () => {
  it('accepts every capital and every alias, with or without accents and in any case', () => {
    for (const q of CAPITAL_QUESTIONS) {
      for (const text of [capitalOf(q), ...(q.acceptedAnswers ?? [])]) {
        expect(matchesTypedAnswer(q, text), `${q.id}: ${text}`).toBe(true);
        expect(matchesTypedAnswer(q, stripAccents(text).toUpperCase()), `${q.id}: ${text}`).toBe(
          true,
        );
      }
    }
  });

  it('accepts "Washington DC", "Washington D.C." and accent-free spellings', () => {
    const q = (code: string) => CAPITAL_QUESTIONS.find((x) => x.correct === code)!;
    for (const text of ['Washington DC', 'washington d.c.', 'Washington', 'Washington, D.C.']) {
      expect(matchesTypedAnswer(q('us'), text), text).toBe(true);
    }
    expect(matchesTypedAnswer(q('is'), 'Reykjavik')).toBe(true);
    expect(matchesTypedAnswer(q('py'), 'asuncion')).toBe(true);
    expect(matchesTypedAnswer(q('cr'), 'San Jose')).toBe(true);
    expect(matchesTypedAnswer(q('mv'), 'Male')).toBe(true);
    expect(matchesTypedAnswer(q('ua'), 'Kiev')).toBe(true);
    expect(matchesTypedAnswer(q('mn'), 'Ulan Bator')).toBe(true);
  });

  it('treats "St.", "St" and "Saint" as the same word', () => {
    expect(saintVariants('Stockholm')).toEqual(['Stockholm']);
    expect(saintVariants('St. George')).toEqual(['St. George', 'Saint George']);
    expect(saintVariants('Saint Helier')).toEqual(['Saint Helier', 'St. Helier']);
    const q: Question = {
      id: 'x',
      category: 'capitals',
      type: 'mcq',
      difficulty: 'hard',
      prompt: 'What is the capital?',
      options: [
        { id: 'a', label: "St. George's" },
        { id: 'b', label: 'Kingstown' },
      ],
      correct: 'a',
      explanation: 'x',
      acceptedAnswers: capitalAnswers("St. George's", []),
    };
    for (const text of ["St. George's", "St George's", "Saint George's", "saint george's"]) {
      expect(matchesTypedAnswer(q, text), text).toBe(true);
    }
  });

  it('never accepts another capital', () => {
    for (const q of CAPITAL_QUESTIONS) {
      for (const other of CAPITAL_CITIES) {
        if (other.code === q.correct) continue;
        expect(matchesTypedAnswer(q, other.capital), `${q.id}: ${other.capital}`).toBe(false);
      }
    }
  });
});

describe('Capital Cities engine', () => {
  const rng = createRng(11);
  const start = (difficulty: Difficulty) =>
    capitalCitiesModule.createInitialState({
      players: [player('a', difficulty), player('b', difficulty)],
      settings,
      rng,
    });
  const run = (s: QuizState, a: Parameters<typeof capitalCitiesModule.reducer>[1]) =>
    capitalCitiesModule.reducer(s, a, { rng });

  it('hard is typed only: options are ignored, a typed capital scores 30', () => {
    let s = start('hard');
    expect(isTypedQuestion(s.current!.question)).toBe(true);
    expect(run(s, { type: 'answer', optionId: String(s.current!.question.correct) })).toBe(s);
    s = run(s, { type: 'text', text: ` ${capitalOf(s.current!.question).toLowerCase()} ` });
    expect(s.scores.a).toBe(30);
    expect(s.current!.answer).toBe(s.current!.question.correct);
  });

  it('a wrong typed capital scores 0; a hint costs 5 points', () => {
    let s = start('hard');
    s = run(s, { type: 'text', text: 'Atlantis' });
    expect(s.current!.answer).toBe(TYPED_WRONG);
    expect(s.scores.a).toBe(0);
    s = run(s, { type: 'next' });
    s = run(s, { type: 'hint' });
    s = run(s, { type: 'text', text: capitalOf(s.current!.question) });
    expect(s.scores.b).toBe(25);
  });

  it('easy and medium are multiple choice only: typed text is ignored', () => {
    for (const d of ['easy', 'medium'] as const) {
      let s = start(d);
      expect(isTypedQuestion(s.current!.question)).toBe(false);
      expect(run(s, { type: 'text', text: capitalOf(s.current!.question) })).toBe(s);
      s = run(s, { type: 'answer', optionId: String(s.current!.question.correct) });
      expect(s.scores.a).toBe(d === 'easy' ? 10 : 20);
    }
  });

  it('re-rolls the wrong capitals each time a question is asked', () => {
    const labels = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const s = capitalCitiesModule.createInitialState({
        players: [player('a', 'easy')],
        settings,
        rng: createRng(seed),
      });
      labels.add(s.current!.question.options.map((o) => o.label).sort().join('|'));
    }
    expect(labels.size).toBeGreaterThan(1);
  });
});

function Harness({ difficulty }: { difficulty: Difficulty }) {
  const players = [player('Ann', difficulty), player('Bob', difficulty)];
  const [rng] = useState(() => createRng(5));
  const [state, setState] = useState(() =>
    capitalCitiesModule.createInitialState({ players, settings, rng }),
  );
  const View = capitalCitiesModule.Component;
  return (
    <View
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={capitalCitiesModule.selectCurrentPlayerId(state)}
      dispatch={(_id, action) => {
        setState((s) => capitalCitiesModule.reducer(s, action, { rng }));
        return true;
      }}
    />
  );
}

describe('Capital Cities view', () => {
  it('easy shows four capitals to pick from and no text box', async () => {
    const user = userEvent.setup();
    render(<Harness difficulty="easy" />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/What is the capital of/);
    expect(screen.getByRole('group', { name: 'Answers' }).querySelectorAll('button')).toHaveLength(4);
    expect(screen.queryByLabelText('Type the capital')).toBeNull();
    await user.click(screen.getByRole('group', { name: 'Answers' }).querySelector('button')!);
    expect(screen.getByLabelText('Answer feedback')).toBeInTheDocument();
  });

  it('hard shows a text box instead of options; a wrong answer shows the capital', async () => {
    const user = userEvent.setup();
    render(<Harness difficulty="hard" />);
    expect(screen.queryByRole('group', { name: 'Answers' })).toBeNull();
    await user.click(screen.getByRole('button', { name: /Hint/ }));
    expect(screen.getByRole('list', { name: 'Hints' })).toHaveTextContent(/It starts with/);
    expect(screen.queryByRole('button', { name: /Hint/ })).toBeNull();
    await user.type(screen.getByLabelText('Type the capital'), 'Atlantis{Enter}');
    const feedback = screen.getByLabelText('Answer feedback');
    expect(feedback).toHaveTextContent('Not quite');
    expect(feedback).toHaveTextContent(/The answer is .+\./);
    expect(feedback).toHaveTextContent('Ann earns 0 points');
    await user.click(screen.getByRole('button', { name: 'Next player' }));
    expect(screen.getByText(/Bob's turn/)).toBeInTheDocument();
  });
});
