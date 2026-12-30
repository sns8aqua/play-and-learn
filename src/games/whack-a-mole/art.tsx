import { Flower2 } from 'lucide-react';

/**
 * A mole and a decoy flower. They differ in shape and in the word under them, not only in
 * colour, so they are told apart without colour vision.
 */
export function MoleArt() {
  return (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden>
      <ellipse cx="32" cy="38" rx="24" ry="22" fill="#8b5a2b" />
      <ellipse cx="32" cy="46" rx="12" ry="9" fill="#d6a671" />
      <circle cx="23" cy="32" r="4" fill="#1e1b4b" />
      <circle cx="41" cy="32" r="4" fill="#1e1b4b" />
      <circle cx="24.5" cy="30.5" r="1.3" fill="#fff" />
      <circle cx="42.5" cy="30.5" r="1.3" fill="#fff" />
      <ellipse cx="32" cy="41" rx="4.5" ry="3.2" fill="#e5487a" />
      <path d="M26 50 h12" stroke="#5b3a1a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function DecoyArt() {
  return <Flower2 aria-hidden className="h-full w-full text-pink-600" strokeWidth={2.2} />;
}
