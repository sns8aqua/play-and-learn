import { Navigate, useParams } from 'react-router-dom';
import { godById, TRADITION_LABEL } from '@/learn/spirituality/content';
import { BackLink, Chip, ContentImage, MantraCard, Section } from './parts';

export function GodPage() {
  const { godId } = useParams();
  const god = godById(godId);
  if (!god) return <Navigate to="/spirituality/gods" replace />;
  return (
    <article className="flex max-w-3xl flex-col gap-5">
      <BackLink to="/spirituality/gods" label="All gods" />
      <header>
        <h1 className="text-3xl font-bold sm:text-4xl text-spirit-700">{god.name}</h1>
        <p lang="ta" className="text-xl text-muted">
          {god.tamilName}
        </p>
        <p className="text-lg text-muted">{god.title}</p>
      </header>
      <ContentImage kind="gods" id={god.id} alt={god.visual} fallback={god.name} />
      <div className="flex flex-wrap gap-2">
        <Chip>{TRADITION_LABEL[god.tradition]}</Chip>
        {god.symbols.map((s) => (
          <Chip key={s}>{s}</Chip>
        ))}
      </div>
      <Section title="Who is this?">
        <p className="text-lg">{god.about}</p>
      </Section>
      <Section title="The story">
        <p className="text-lg">{god.story}</p>
        <p className="mt-2 rounded-2xl bg-spirit-100 p-3 text-lg">
          <span className="font-bold">What we learn:</span> {god.lesson}
        </p>
      </Section>
      <Section title={god.mantras.length > 1 ? 'Mantras' : 'Mantra'}>
        <ul className="flex flex-col gap-3">
          {god.mantras.map((m) => (
            <MantraCard key={m.id} {...m} />
          ))}
        </ul>
      </Section>
    </article>
  );
}
