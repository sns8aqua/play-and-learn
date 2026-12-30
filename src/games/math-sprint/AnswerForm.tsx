import { useRef, useState } from 'react';
import { Check, SkipForward } from 'lucide-react';
import { Button } from '@/components/Button';

interface Props {
  onAnswer: (text: string) => void;
  onSkip: () => void;
}

/** Number box that keeps focus between sums: type, press Enter, type the next one. */
export function AnswerForm({ onAnswer, onSkip }: Props) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const valid = /^\s*\d{1,4}\s*$/.test(text);
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onAnswer(text);
        setText('');
      }}
    >
      <label className="flex w-40 flex-col gap-1 font-bold">
        Answer
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value.replace(/[^\d\s]/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          className="min-h-14 rounded-2xl px-4 font-display text-3xl font-bold ring-2 ring-slate-300 focus:ring-brand-500"
        />
      </label>
      <Button type="submit" disabled={!valid}>
        <Check aria-hidden /> Check
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          onSkip();
          setText('');
          input.current?.focus();
        }}
      >
        <SkipForward aria-hidden /> Skip
      </Button>
    </form>
  );
}
