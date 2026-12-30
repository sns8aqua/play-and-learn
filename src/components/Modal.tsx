import { useId, useRef, type ReactNode } from 'react';
import { useFocusTrap } from './useFocusTrap';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ open, title, onClose, children }: Props) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(open, panel, onClose);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/60 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="w-full max-w-md rounded-card bg-surface p-6 shadow-pop"
      >
        <h2 id={titleId} className="mb-3 text-2xl font-bold">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
