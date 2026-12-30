import { existsSync } from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import { validateQuestions } from '@/core/questions/validate';
import type { GameSettings, Player } from '@/core/types';
import { BANK_CONFIGS } from '../content/banks';
import { checkContent, type RawFile } from '../content/check';
import { continentOptions } from '../content/continentBuild';
import { CONTINENT_ENTRIES } from '../content/continentsQuiz';
import { COUNTRIES } from '../content/flag';
import { WORLD_CONTINENTS } from '../content/schema';
import { continentsQuizModule } from '.';
import { CONTINENT_CATEGORIES, CONTINENT_QUESTIONS, freshenContinent } from './data/questions';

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
const rules = BANK_CONFIGS.find((b) => b.id === 'continents-quiz')!.rules;
const answerOf = (q: (typeof CONTINENT_QUESTIONS)[number]) =>
  q.options.find((o) => o.id === q.correct)!.label;

describe('Continents Quiz content', () => {
  it('passes the bank validator: 30+ per difficulty, 8+ per category and difficulty', () => {
    expect(validateQuestions(CONTINENT_QUESTIONS, rules)).toEqual([]);
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const tier = CONTINENT_QUESTIONS.filter((q) => q.difficulty === d);
      expect(tier.length).toBeGreaterThanOrEqual(30);
      for (const c of CONTINENT_CATEGORIES) {
        expect(tier.filter((q) => q.category === c).length, `${d} ${c}`).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it('has unique prompts, an explanation for each, and every continent as an answer', () => {
    const prompts = CONTINENT_QUESTIONS.map((q) => q.prompt.toLowerCase());
    expect(new Set(prompts).size).toBe(prompts.length);
    for (const q of CONTINENT_QUESTIONS) expect(q.explanation.length, q.id).toBeGreaterThan(20);
    const answers = new Set(CONTINENT_QUESTIONS.map(answerOf));
    expect([...answers].sort()).toEqual([...WORLD_CONTINENTS].sort());
  });

  it('country items show a bundled flag and agree with the flag bank', () => {
    const byCode = new Map(COUNTRIES.map((c) => [c.code, c]));
    const countryQs = CONTINENT_QUESTIONS.filter((q) => q.category === 'Countries');
    expect(countryQs.length).toBeGreaterThanOrEqual(30);
    for (const q of countryQs) {
      expect(q.type, q.id).toBe('picture');
      const country = byCode.get(q.image!)!;
      expect(country, q.id).toBeDefined();
      expect(answerOf(q)).toBe(country.continent);
      expect(q.prompt).toContain(country.name);
      expect(existsSync(path.resolve('node_modules/flag-icons/flags/4x3', `${q.image}.svg`))).toBe(true);
    }
    // Countries that span two continents are left out (the answer would depend on a definition).
    for (const code of ['ru', 'tr', 'eg', 'kz', 'ge', 'am', 'az', 'cy', 'id', 'pa']) {
      expect(countryQs.some((q) => q.image === code), code).toBe(false);
    }
    for (const q of CONTINENT_QUESTIONS.filter((x) => x.category !== 'Countries')) {
      expect(q.image, q.id).toBeUndefined();
    }
  });

  it('every item is a draft with a source', () => {
    for (const e of CONTINENT_ENTRIES) {
      expect(e.review.status, e.question.id).toBe('draft');
      expect(e.review.source.length, e.question.id).toBeGreaterThan(10);
    }
  });

  it('the content check rejects a country item whose continent disagrees with the flag bank', () => {
    const modules = import.meta.glob('../../../content/**/*.json', { eager: true, import: 'default' });
    const files: RawFile[] = Object.entries(modules).map(([p, data]) => ({
      path: p.replace('../../../', ''),
      data: structuredClone(data),
    }));
    const file = files.find((f) => f.path.endsWith('continents-quiz/countries.json'))!;
    const item = (file.data as { items: { continent: string }[] }).items[0]!;
    item.continent = item.continent === 'Asia' ? 'Europe' : 'Asia';
    const errors = checkContent(files, { today: '2026-12-30' }).errors.join('\n');
    expect(errors).toMatch(/but the flag bank says/);
  });
});

describe('Continents Quiz options', () => {
  it('four distinct continents including the answer, re-rolled each ask', () => {
    const rng = createRng(3);
    for (const c of WORLD_CONTINENTS) {
      const options = continentOptions(c, rng);
      expect(options).toHaveLength(4);
      expect(new Set(options.map((o) => o.label)).size).toBe(4);
      expect(options.filter((o) => o.label === c)).toHaveLength(1);
      expect(options.every((o) => WORLD_CONTINENTS.includes(o.label as never))).toBe(true);
    }
    const q = CONTINENT_QUESTIONS[0]!;
    const sets = new Set(
      [1, 2, 3, 4, 5, 6].map((seed) =>
        freshenContinent(q, createRng(seed))
          .options.map((o) => o.label)
          .join('|'),
      ),
    );
    expect(sets.size).toBeGreaterThan(1);
    expect(freshenContinent(q, createRng(1)).correct).toBe(q.correct);
  });
});

function Harness() {
  const players = [player('Ann', 'easy'), player('Bob', 'easy')];
  const [rng] = useState(() => createRng(5));
  const [state, setState] = useState(() =>
    continentsQuizModule.createInitialState({ players, settings, rng }),
  );
  const View = continentsQuizModule.Component;
  return (
    <View
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={continentsQuizModule.selectCurrentPlayerId(state)}
      dispatch={(_id, action) => {
        setState((s) => continentsQuizModule.reducer(s, action, { rng }));
        return true;
      }}
    />
  );
}

describe('Continents Quiz view', () => {
  it('shows a flag only for country questions, four continents, and feedback', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    for (let i = 0; i < 6; i++) {
      const heading = screen.getByRole('heading', { level: 2 }).textContent ?? '';
      expect(heading).toMatch(/continent/i);
      const q = CONTINENT_QUESTIONS.find((x) => x.prompt === heading)!;
      const flag = screen.queryByRole('img', { name: 'Flag of the country in the question' });
      expect(flag !== null, heading).toBe(q.category === 'Countries');
      const options = screen.getByRole('group', { name: 'Answers' }).querySelectorAll('button');
      expect(options).toHaveLength(4);
      await user.click(options[0]!);
      expect(screen.getByLabelText('Answer feedback')).toHaveTextContent(q.explanation);
      await user.click(screen.getByRole('button', { name: /Next player|See results/ }));
    }
  });
});
