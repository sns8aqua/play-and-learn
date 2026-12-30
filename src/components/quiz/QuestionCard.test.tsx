import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Question } from '@/core/questions/types';
import { QuestionCard } from './QuestionCard';

const question: Question = {
  id: 'q1',
  category: 'x',
  type: 'mcq',
  difficulty: 'medium',
  prompt: 'Capital of France?',
  options: [
    { id: 'a', label: 'Paris' },
    { id: 'b', label: 'Rome' },
  ],
  correct: 'a',
  explanation: 'Paris sits on the Seine.',
  hints: ['Starts with P'],
};

function Harness({ answer, hintsUsed = 0 }: { answer: string | null; hintsUsed?: number }) {
  return (
    <QuestionCard
      question={question}
      playerName="Ann"
      hintsUsed={hintsUsed}
      answer={answer}
      onAnswer={vi.fn()}
      onHint={vi.fn()}
      onNext={vi.fn()}
    />
  );
}

describe('QuestionCard', () => {
  it('reports the chosen option while open', async () => {
    const onAnswer = vi.fn();
    render(
      <QuestionCard
        question={question}
        playerName="Ann"
        hintsUsed={0}
        answer={null}
        onAnswer={onAnswer}
        onHint={vi.fn()}
        onNext={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText('Answer feedback')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Paris/ }));
    expect(onAnswer).toHaveBeenCalledWith('a');
  });
  it('shows explanation and points after a correct answer', () => {
    render(<Harness answer="a" />);
    const fb = screen.getByLabelText('Answer feedback');
    expect(fb).toHaveTextContent('Correct!');
    expect(fb).toHaveTextContent('Paris sits on the Seine.');
    expect(fb).toHaveTextContent('Ann earns 20 points');
  });
  it('shows the right answer and 0 points when wrong; hints reduce points', () => {
    render(<Harness answer="b" />);
    expect(screen.getByLabelText('Answer feedback')).toHaveTextContent('The answer is Paris');
    expect(screen.getByLabelText('Answer feedback')).toHaveTextContent('0 points');
  });
  it('deducts hint penalty', () => {
    render(<Harness answer="a" hintsUsed={1} />);
    expect(screen.getByText('Starts with P')).toBeInTheDocument();
    expect(screen.getByLabelText('Answer feedback')).toHaveTextContent('earns 15 points');
  });
  it('offers a hint button while open', async () => {
    const onHint = vi.fn();
    render(
      <QuestionCard
        question={question}
        playerName="Ann"
        hintsUsed={0}
        answer={null}
        onAnswer={vi.fn()}
        onHint={onHint}
        onNext={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /Hint/ }));
    expect(onHint).toHaveBeenCalled();
  });
});
