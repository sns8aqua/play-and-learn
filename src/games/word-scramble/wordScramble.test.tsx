import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { createRng } from '@/core/rng';
import { letterKey } from '@/core/questions/scramble';
import { validateQuestions } from '@/core/questions/validate';
import type { GameSettings, Player } from '@/core/types';
import { BANK_CONFIGS } from '../content/banks';
import { wordScrambleModule } from '.';
import { WORD_CATEGORIES, WORD_QUESTIONS, WORD_RULES } from './data/words';
import { answerOf, createWordEngine, rescramble, WORDS_PER_PLAYER, type WordState } from './engine';

const player = (id: string, extra: Partial<Player> = {}): Player => ({
  id,
  name: id,
  avatar: 'x',
  colour: 'red',
  ageGroup: '10-12',
  score: 0,
  ...extra,
});
const settings: GameSettings = { difficultyMode: 'individual', sharedDifficulty: 'easy' };
const m = wordScrambleModule;
const start = (players: Player[], seed = 1) => {
  const rng = createRng(seed);
  return { rng, s: m.createInitialState({ players, settings, rng }) as WordState };
};
const wordNow = (s: WordState) => answerOf(s.current!.question);

describe('Word Scramble content', () => {
  const rules = BANK_CONFIGS.find((b) => b.id === 'word-scramble')!.rules;

  it('passes the bank validator: 30 words per tier, every category, lengths, anagrams', () => {
    expect(validateQuestions(WORD_QUESTIONS, rules)).toEqual([]);
    for (const d of ['easy', 'medium', 'hard'] as const) {
      const tier = WORD_QUESTIONS.filter((q) => q.difficulty === d);
      expect(tier.length).toBeGreaterThanOrEqual(30);
      const [min, max] = WORD_RULES.length[d];
      for (const q of tier) {
        expect(answerOf(q).length, q.id).toBeGreaterThanOrEqual(min);
        expect(answerOf(q).length, q.id).toBeLessThanOrEqual(max);
      }
      for (const c of WORD_CATEGORIES) expect(tier.some((q) => q.category === c)).toBe(true);
    }
  });

  it('every word has a first-letter hint, a clue and an explanation', () => {
    for (const q of WORD_QUESTIONS) {
      const w = answerOf(q);
      expect(q.hints?.[0], q.id).toBe(`The word starts with "${w[0]!.toUpperCase()}".`);
      expect(q.hints?.[1], q.id).toMatch(/^Clue: /);
      expect(q.explanation.toLowerCase(), q.id).toContain(w);
    }
  });

  it('every word re-scrambles to the same letters, never the word or an accepted answer', () => {
    for (const q of WORD_QUESTIONS) {
      for (let seed = 0; seed < 30; seed++) {
        const shown = rescramble(q, createRng(seed)).prompt;
        expect(letterKey(shown), q.id).toBe(letterKey(answerOf(q)));
        expect(shown, q.id).not.toBe(answerOf(q));
        expect(q.acceptedAnswers ?? []).not.toContain(shown);
      }
    }
  });
});

describe('Word Scramble engine', () => {
  it('follows age group: 4-9 get easy (3-5 letters), adults hard (7-10 letters)', () => {
    const { s } = start([
      player('kid', { ageGroup: '4-6' }),
      player('adult', { ageGroup: 'adult' }),
    ]);
    expect(s.current!.question.difficulty).toBe('easy');
    expect(wordNow(s).length).toBeLessThanOrEqual(5);
    expect(s.difficulties).toEqual({ kid: 'easy', adult: 'hard' });
  });

  it('accepts typed answers regardless of case, accents and extra spaces', () => {
    const variants = (w: string) => [
      w.toUpperCase(),
      `   ${w}  `,
      `${w.slice(0, 1).toUpperCase()}${w.slice(1)}`,
      // every vowel accented (e -> é): accents are ignored
      w.replace(/[aeiou]/g, (v) => `${v}\u0301`).normalize('NFC'),
    ];
    const { rng, s } = start([player('a')], 3);
    for (const text of variants(wordNow(s))) {
      const after = m.reducer(s, { type: 'text', text }, { rng });
      expect(after.current!.points, JSON.stringify(text)).toBe(20);
      expect(after.tally.a!.correct).toBe(1);
    }
  });

  it('accepts listed anagrams ("thicken" for "kitchen")', () => {
    const kitchen = WORD_QUESTIONS.filter((q) => answerOf(q) === 'kitchen');
    const e = createWordEngine(kitchen);
    const rng = createRng(1);
    const s = e.createInitialState({
      players: [player('a', { difficulty: 'hard' })],
      settings,
      rng,
    });
    expect(e.reducer(s, { type: 'text', text: 'Thicken' }, { rng }).current!.points).toBe(30);
  });

  it('hints show the first letter, then the clue, and cost 5 points each', () => {
    const { rng, s } = start([player('a', { difficulty: 'easy' })], 5);
    const h1 = m.reducer(s, { type: 'hint' }, { rng });
    const h2 = m.reducer(h1, { type: 'hint' }, { rng });
    expect(m.reducer(h2, { type: 'hint' }, { rng })).toBe(h2); // no third hint
    expect(h2.current!.hintsUsed).toBe(2);
    expect(m.reducer(h1, { type: 'text', text: wordNow(s) }, { rng }).current!.points).toBe(5);
    expect(m.reducer(h2, { type: 'text', text: wordNow(s) }, { rng }).current!.points).toBe(1);
  });

  it('a wrong word or giving up scores 0 and still moves on; answering twice is ignored', () => {
    const { rng, s } = start([player('a'), player('b')], 6);
    const wrong = m.reducer(s, { type: 'text', text: 'zzzz' }, { rng });
    expect(wrong.current!.points).toBe(0);
    expect(m.reducer(wrong, { type: 'text', text: wordNow(s) }, { rng })).toBe(wrong);
    const gaveUp = m.reducer(s, { type: 'giveUp' }, { rng });
    expect(gaveUp.current!.points).toBe(0);
    expect(gaveUp.tally.a).toEqual({ correct: 0, total: 1 });
    const next = m.reducer(gaveUp, { type: 'next' }, { rng });
    expect(m.selectCurrentPlayerId(next)).toBe('b');
  });

  it('plays to a result without repeating a word; solo play has no winner', () => {
    const { rng, s: first } = start([player('a', { difficulty: 'medium' })], 8);
    let s = first;
    const seen: string[] = [];
    while (!s.finished) {
      seen.push(s.current!.question.id);
      s = m.reducer(s, { type: 'text', text: wordNow(s) }, { rng });
      s = m.reducer(s, { type: 'next' }, { rng });
    }
    expect(seen).toHaveLength(WORDS_PER_PLAYER);
    expect(new Set(seen).size).toBe(seen.length);
    const result = m.selectResult(s)!;
    expect(result.winnerIds).toEqual([]);
    expect(result.scores.a).toBe(WORDS_PER_PLAYER * 20);
    expect(result.correct!.a).toEqual({ correct: WORDS_PER_PLAYER, total: WORDS_PER_PLAYER });
  });

  it('is deterministic per seed', () => {
    const run = () => {
      const { rng, s } = start([player('a'), player('b', { ageGroup: '4-6' })], 11);
      const next = m.reducer(m.reducer(s, { type: 'giveUp' }, { rng }), { type: 'next' }, { rng });
      return [s.current!.question.prompt, next.current!.question.prompt];
    };
    expect(run()).toEqual(run());
  });
});

function Harness({ players }: { players: Player[] }) {
  const [rng] = useState(() => createRng(9));
  const [state, setState] = useState(() => m.createInitialState({ players, settings, rng }));
  const View = m.Component;
  return (
    <View
      state={state}
      players={players}
      settings={settings}
      currentPlayerId={m.selectCurrentPlayerId(state)}
      dispatch={(_id, action) => {
        setState((s: WordState) => m.reducer(s, action, { rng }));
        return true;
      }}
    />
  );
}

describe('Word Scramble view', () => {
  it('shows the letters, reveals hints and accepts the typed word', async () => {
    const user = userEvent.setup();
    render(<Harness players={[player('Ann', { difficulty: 'easy' }), player('Bob')]} />);
    expect(screen.getByRole('heading', { name: 'Unscramble the letters' })).toBeInTheDocument();
    const letters = screen
      .getByText(/^Scrambled letters:/)
      .textContent!.replace('Scrambled letters: ', '');
    const key = letterKey(letters.replace(/ /g, '').toLowerCase());
    const word = answerOf(
      WORD_QUESTIONS.find((q) => letterKey(answerOf(q)) === key && q.difficulty === 'easy')!,
    );
    await user.click(screen.getByRole('button', { name: /Hint/ }));
    expect(screen.getByRole('list', { name: 'Hints' })).toHaveTextContent(
      `The word starts with "${word[0]!.toUpperCase()}"`,
    );
    await user.type(screen.getByLabelText('Type the word'), word.toUpperCase());
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));
    const feedback = screen.getByLabelText('Answer feedback');
    expect(feedback).toHaveTextContent('Correct!');
    expect(feedback).toHaveTextContent('Ann earns 5 points');
    await user.click(screen.getByRole('button', { name: 'Next player' }));
    expect(screen.getByText(/Word 2 of 10 · Bob's turn/)).toBeInTheDocument();
  });

  it('giving up shows the word', async () => {
    const user = userEvent.setup();
    render(<Harness players={[player('Ann')]} />);
    await user.click(screen.getByRole('button', { name: 'Give up' }));
    expect(screen.getByLabelText('Answer feedback')).toHaveTextContent(
      /Not quite.*The answer is [A-Z]+/,
    );
  });
});
