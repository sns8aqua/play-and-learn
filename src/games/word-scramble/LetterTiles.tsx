/** The scrambled letters as large tiles; screen readers get them spelled out once. */
export function LetterTiles({ letters }: { letters: string }) {
  const list = [...letters.toUpperCase()];
  return (
    <div>
      <p className="sr-only">Scrambled letters: {list.join(' ')}</p>
      <div aria-hidden="true" data-testid="letter-tiles" className="flex flex-wrap gap-2">
        {list.map((letter, i) => (
          <span
            key={`${letter}-${i}`}
            className="grid h-14 w-12 place-items-center rounded-2xl bg-general-100 font-display text-3xl font-bold text-general-700 shadow-card ring-2 ring-general-500 sm:h-16 sm:w-14"
          >
            {letter}
          </span>
        ))}
      </div>
    </div>
  );
}
