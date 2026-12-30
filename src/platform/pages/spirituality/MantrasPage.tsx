import { Link } from 'react-router-dom';
import { MANTRAS } from '@/learn/spirituality/content';
import { BackLink, MantraCard } from './parts';

export function MantrasPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <BackLink to="/spirituality" label="Spirituality" />
      <h1 className="text-4xl font-bold text-spirit-700">Mantras</h1>
      <p className="text-lg text-slate-600">
        A mantra is a short prayer that is repeated slowly with a calm mind. Say them softly, and
        learn the meaning along with the sound.
      </p>
      <ul className="flex flex-col gap-3">
        {MANTRAS.map((m) => (
          <MantraCard
            key={m.id}
            {...m}
            godName={
              <Link to={`/spirituality/gods/${m.godId}`} className="underline">
                {m.godName}
              </Link>
            }
          />
        ))}
      </ul>
    </div>
  );
}
