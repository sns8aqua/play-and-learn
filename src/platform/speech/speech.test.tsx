import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QuestionCard } from '@/components/quiz/QuestionCard';
import type { Question } from '@/core/questions/types';
import { SettingsPage } from '@/platform/pages/SettingsPage';
import { useSettingsStore } from '@/platform/stores/settingsStore';
import { resetStores } from '@/test/fixtures';

const question: Question = {
  id: 'q1',
  category: 'geography',
  type: 'mcq',
  difficulty: 'easy',
  prompt: 'Which is the largest ocean?',
  options: [
    { id: 'a', label: 'Pacific' },
    { id: 'b', label: 'Atlantic' },
  ],
  correct: 'a',
  explanation: 'The Pacific is the biggest.',
  points: 10,
};
const card = () => (
  <QuestionCard
    question={question}
    playerName="Ann"
    hintsUsed={0}
    answer={null}
    onAnswer={() => {}}
    onHint={() => {}}
    onNext={() => {}}
  />
);
const readAloud = (readAloud: boolean) =>
  useSettingsStore.setState((s) => ({ settings: { ...s.settings, readAloud } }));

const spoken: string[] = [];
function installSpeech() {
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  );
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: { cancel: vi.fn(), speak: (u: { text: string }) => spoken.push(u.text) },
  });
}

beforeEach(() => {
  resetStores();
  spoken.length = 0;
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, 'speechSynthesis');
});

describe('read aloud', () => {
  it('hides the Listen button and disables the setting when speechSynthesis is missing', () => {
    readAloud(true);
    render(card());
    expect(screen.queryByRole('button', { name: 'Read aloud' })).toBeNull();
    // gameplay is unaffected
    expect(screen.getByRole('button', { name: /Pacific/ })).toBeEnabled();
    render(<SettingsPage />);
    expect(screen.getByRole('switch', { name: /Read aloud/ })).toBeDisabled();
  });

  it('shows no button while the setting is off, even when supported', () => {
    installSpeech();
    render(card());
    expect(screen.queryByRole('button', { name: 'Read aloud' })).toBeNull();
    expect(spoken).toEqual([]);
  });

  it('reads the question once when it appears and again on demand', async () => {
    installSpeech();
    readAloud(true);
    render(card());
    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toContain('Which is the largest ocean?');
    expect(spoken[0]).toContain('A. Pacific');
    await userEvent.click(screen.getByRole('button', { name: 'Read aloud' }));
    expect(spoken).toHaveLength(2);
  });

  it('the settings switch persists the choice when supported', async () => {
    installSpeech();
    render(<SettingsPage />);
    await userEvent.click(screen.getByRole('switch', { name: /Read aloud/ }));
    expect(useSettingsStore.getState().settings.readAloud).toBe(true);
  });
});
