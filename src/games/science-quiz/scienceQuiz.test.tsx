import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import { AGE_DIFFICULTY } from '@/core/questions/types';
import { validateQuestions } from '@/core/questions/validate';
import type { GameSettings, Player } from '@/core/types';
import { BANK_CONFIGS } from '../content/banks';
import { checkContent, type RawFile } from '../content/check';
import { SCIENCE_ENTRIES } from '../content/scienceQuiz';
import { scienceQuizModule } from '.';
import { SCIENCE_CATEGORIES, SCIENCE_QUESTIONS } from './data/questions';

const player = (id: string, ageGroup: Player['ageGroup']): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup,
  score: 0,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };
const rules = BANK_CONFIGS.find((b) => b.id === 'science-quiz')!.rules;
const TIERS = ['easy', 'medium', 'hard'] as const;

describe('Science Quiz content', () => {
  it('passes the bank validator: 6 categories, 4+ per category and tier, balanced true/false', () => {
    expect(rules.categories).toHaveLength(6);
    expect(validateQuestions(SCIENCE_QUESTIONS, rules)).toEqual([]);
    for (const d of TIERS) {
      for (const c of SCIENCE_CATEGORIES) {
        const n = SCIENCE_QUESTIONS.filter((q) => q.difficulty === d && q.category === c).length;
        expect(n, `${d} ${c}`).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('mixes multiple choice and true/false in every tier and category', () => {
    for (const d of TIERS) {
      for (const c of SCIENCE_CATEGORIES) {
        const qs = SCIENCE_QUESTIONS.filter((q) => q.difficulty === d && q.category === c);
        expect(qs.some((q) => q.type === 'mcq'), `${d} ${c}`).toBe(true);
        expect(qs.some((q) => q.type === 'tf'), `${d} ${c}`).toBe(true);
      }
      const tfs = SCIENCE_QUESTIONS.filter((q) => q.difficulty === d && q.type === 'tf');
      const share = tfs.filter((q) => q.correct === 'true').length / tfs.length;
      expect(share).toBeGreaterThanOrEqual(0.4);
      expect(share).toBeLessThanOrEqual(0.6);
    }
  });

  it('every question is explained, mcq has 4 distinct options, prompts are unique', () => {
    for (const q of SCIENCE_QUESTIONS) {
      expect(q.explanation.length, q.id).toBeGreaterThan(20);
      if (q.type === 'mcq') {
        expect(q.options, q.id).toHaveLength(4);
        expect(new Set(q.options.map((o) => o.label.toLowerCase())).size, q.id).toBe(4);
      }
    }
    const prompts = SCIENCE_QUESTIONS.map((q) => q.prompt.toLowerCase());
    expect(new Set(prompts).size).toBe(prompts.length);
  });

  it('is a separate bank: no prompt repeats a Trivia Battle or True or False prompt', () => {
    const others = import.meta.glob<{ items: { prompt: string }[] }>(
      ['../../../content/trivia-battle/*.json', '../../../content/true-or-false/*.json'],
      { eager: true, import: 'default' },
    );
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const seen = new Set(Object.values(others).flatMap((f) => f.items.map((i) => norm(i.prompt))));
    expect(seen.size).toBeGreaterThan(150);
    for (const q of SCIENCE_QUESTIONS) expect(seen.has(norm(q.prompt)), q.id).toBe(false);
  });

  it('every item is a draft with a source', () => {
    for (const e of SCIENCE_ENTRIES) {
      expect(e.review.status, e.question.id).toBe('draft');
      expect(e.review.source.length, e.question.id).toBeGreaterThan(10);
    }
  });

  it('the content check rejects a mixed item without a valid type', () => {
    const modules = import.meta.glob('../../../content/**/*.json', { eager: true, import: 'default' });
    const files: RawFile[] = Object.entries(modules).map(([p, data]) => ({
      path: p.replace('../../../', ''),
      data: structuredClone(data),
    }));
    const file = files.find((f) => f.path.endsWith('science-quiz/space.json'))!;
    (file.data as { items: Record<string, unknown>[] }).items[0]!.type = 'odd';
    expect(checkContent(files, { today: '2026-12-30' }).errors.join('\n')).toMatch(
      /"type" must be "mcq" or "tf"/,
    );
  });
});

describe('Science Quiz difficulty by age group', () => {
  it('each age group gets questions from its default tier', () => {
    for (const age of Object.keys(AGE_DIFFICULTY) as Player['ageGroup'][]) {
      const rng = createRng(4);
      const s = scienceQuizModule.createInitialState({ players: [player('a', age)], settings, rng });
      expect(s.current!.question.difficulty, age).toBe(AGE_DIFFICULTY[age]);
    }
  });
});

function Harness() {
  const players = [player('Ann', '7-9'), player('Bob', 'adult')];
  const [rng] = useState(() => createRng(2));
  const [state, setState] = useState(() =>
    scienceQuizModule.createInitialState({ players, settings, rng }),
  );
  const View = scienceQuizModule.Component;
  return (
    <View
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={scienceQuizModule.selectCurrentPlayerId(state)}
      dispatch={(_id, action) => {
        setState((s) => scienceQuizModule.reducer(s, action, { rng }));
        return true;
      }}
    />
  );
}

describe('Science Quiz view', () => {
  it('shows 2 options for true/false and 4 for multiple choice, then the explanation', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    for (let i = 0; i < 10; i++) {
      const prompt = screen.getByRole('heading', { level: 2 }).textContent;
      const q = SCIENCE_QUESTIONS.find((x) => x.prompt === prompt)!;
      const options = screen.getByRole('group', { name: 'Answers' }).querySelectorAll('button');
      expect(options).toHaveLength(q.type === 'tf' ? 2 : 4);
      await user.click(options[0]!);
      expect(screen.getByLabelText('Answer feedback')).toHaveTextContent(q.explanation);
      await user.click(screen.getByRole('button', { name: /Next player|See results/ }));
    }
  });
});
