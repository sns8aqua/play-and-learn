import { BookOpen, Flame, PartyPopper } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FESTIVALS, GODS, MANTRAS } from '@/learn/spirituality/content';

const TILES = [
  {
    to: '/spirituality/gods',
    label: 'Gods & Goddesses',
    Icon: Flame,
    count: `${GODS.length} deities`,
    blurb: 'Pictures, short stories and lessons.',
  },
  {
    to: '/spirituality/mantras',
    label: 'Mantras',
    Icon: BookOpen,
    count: `${MANTRAS.length} mantras`,
    blurb: 'With the original script, how to say it and what it means.',
  },
  {
    to: '/spirituality/festivals',
    label: 'Festivals of India',
    Icon: PartyPopper,
    count: `${FESTIVALS.length} festivals`,
    blurb: 'What we celebrate, why, and how.',
  },
];

export function SpiritualityHome() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-bold sm:text-4xl text-spirit-700">Spirituality</h1>
        <p className="text-lg text-muted">
          Stories, mantras and festivals from Tamil and wider Indian traditions. Read and learn
          together.
        </p>
      </header>
      <nav aria-label="Spirituality sections" className="grid gap-3 sm:grid-cols-3">
        {TILES.map(({ to, label, Icon, count, blurb }) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-touch flex-col gap-1 rounded-card bg-spirit-100 p-5 text-spirit-700 shadow-card"
          >
            <Icon size={32} aria-hidden />
            <span className="font-display text-2xl font-bold">{label}</span>
            <span className="text-sm font-bold">{count}</span>
            <span className="text-muted">{blurb}</span>
          </Link>
        ))}
      </nav>
      <p className="text-sm text-muted">
        Stories differ between regions and families. These are short, simple versions for learning.
        Ask an elder about your family's own traditions.
      </p>
    </div>
  );
}
