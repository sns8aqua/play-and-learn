import { X } from 'lucide-react';
import { useNoticeStore } from './stores/notices';

/** Non-blocking storage/app notices. */
export function NoticeBanner() {
  const notices = useNoticeStore((s) => s.notices);
  const dismiss = useNoticeStore((s) => s.dismiss);
  if (notices.length === 0) return null;
  return (
    <div className="mb-4 flex flex-col gap-2">
      {notices.map((n) => (
        <div
          key={n.id}
          role="status"
          className="flex items-center gap-3 rounded-2xl bg-amber-100 px-4 py-3 font-bold text-amber-900"
        >
          <span className="flex-1">{n.message}</span>
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => dismiss(n.id)}
            className="flex min-h-touch min-w-touch items-center justify-center rounded-2xl hover:bg-amber-200"
          >
            <X aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
