import { useState } from 'react';
import { Button } from '@/components/Button';

/** "Or type your answer" box. Submits on Enter or the button; ignores empty input. */
export function TypedAnswer({
  onSubmit,
  label = 'Or type the country',
}: {
  onSubmit: (text: string) => void;
  /** Visible label of the text box (Capital Cities: "Type the capital", Word Scramble: "Type the word"). */
  label?: string;
}) {
  const [text, setText] = useState('');
  return (
    <form
      aria-label="Type your answer"
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit(text);
      }}
    >
      <label className="flex min-w-48 flex-1 flex-col gap-1 font-bold">
        {label}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          autoCapitalize="words"
          className="min-h-12 rounded-2xl px-4 text-xl font-normal ring-2 ring-slate-300 focus:ring-brand-500"
        />
      </label>
      <Button type="submit" disabled={!text.trim()}>
        Submit answer
      </Button>
    </form>
  );
}
