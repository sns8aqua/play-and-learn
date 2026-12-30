import { Navigate, useParams } from 'react-router-dom';
import { FAITH_LABEL, festivalById } from '@/learn/spirituality/content';
import { BackLink, Chip, ContentImage, Section } from './parts';

export function FestivalPage() {
  const { festivalId } = useParams();
  const fest = festivalById(festivalId);
  if (!fest) return <Navigate to="/spirituality/festivals" replace />;
  return (
    <article className="flex max-w-3xl flex-col gap-5">
      <BackLink to="/spirituality/festivals" label="All festivals" />
      <header>
        <h1 className="text-3xl font-bold sm:text-4xl text-spirit-700">{fest.name}</h1>
        <p lang="ta" className="text-xl text-muted">
          {fest.tamilName}
        </p>
        <p className="text-lg text-muted">{fest.summary}</p>
      </header>
      <ContentImage kind="festivals" id={fest.id} alt={fest.visual} fallback={fest.name} />
      <div className="flex flex-wrap gap-2">
        <Chip>{FAITH_LABEL[fest.faith]}</Chip>
        <Chip>{fest.region}</Chip>
        <Chip>{fest.when}</Chip>
      </div>
      <Section title="About this festival">
        <p className="text-lg">{fest.story}</p>
      </Section>
      <Section title="How people celebrate">
        <ul className="list-disc pl-6 text-lg">
          {fest.howCelebrated.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      </Section>
      <Section title="Special food">
        <p className="text-lg">{fest.food}</p>
      </Section>
    </article>
  );
}
