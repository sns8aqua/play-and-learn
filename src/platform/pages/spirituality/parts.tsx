import type { ReactNode } from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { imageFor } from '@/learn/spirituality/images';

/** Picture for a god or festival, or a soft placeholder until the real image is added. */
export function ContentImage({
  kind,
  id,
  alt,
  fallback,
  className = '',
}: {
  kind: 'gods' | 'festivals';
  id: string;
  alt: string;
  fallback: string;
  className?: string;
}) {
  const src = imageFor(kind, id);
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={`aspect-[4/3] w-full rounded-card object-cover ${className}`}
      />
    );
  }
  return (
    <div
      role="img"
      aria-label={alt}
      className={`flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-card bg-gradient-to-br from-spirit-100 to-spirit-50 text-spirit-700 ${className}`}
    >
      <Sparkles size={36} aria-hidden />
      <span className="px-3 text-center font-display text-xl font-bold">{fallback}</span>
    </div>
  );
}

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-touch items-center gap-2 self-start rounded-2xl font-bold text-spirit-700 hover:underline"
    >
      <ArrowLeft size={20} aria-hidden /> {label}
    </Link>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-spirit-100 px-3 py-1 text-sm font-bold text-spirit-700">
      {children}
    </span>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-card bg-surface p-5 shadow-card">
      <h2 className="text-xl font-bold sm:text-2xl text-spirit-700">{title}</h2>
      {children}
    </section>
  );
}

export function MantraCard({
  text,
  lang,
  transliteration,
  meaning,
  when,
  godName,
}: {
  text: string;
  lang: 'sa' | 'ta';
  transliteration: string;
  meaning: string;
  when: string;
  godName?: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-card border-2 border-spirit-100 bg-spirit-50 p-4">
      {godName && <div className="text-sm font-bold text-spirit-700">{godName}</div>}
      <p lang={lang === 'sa' ? 'sa' : 'ta'} className="text-2xl font-bold leading-relaxed">
        {text}
      </p>
      <p className="italic text-muted">{transliteration}</p>
      <p>
        <span className="font-bold">Meaning:</span> {meaning}
      </p>
      <p className="text-sm text-muted">
        <span className="font-bold">When:</span> {when}
      </p>
    </li>
  );
}
