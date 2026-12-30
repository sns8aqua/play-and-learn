import { Construction } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';

export function StubPage({ title }: { title: string }) {
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-4xl font-bold">{title}</h1>
      <EmptyState
        icon={<Construction size={36} aria-hidden />}
        title="Coming soon"
        message={`${title} is not built yet. It arrives in a later update.`}
      />
    </div>
  );
}
