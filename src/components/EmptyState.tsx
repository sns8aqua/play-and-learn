import type { ReactNode } from 'react';

interface Props {
  title: string;
  message?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, message, icon, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border-2 border-dashed border-edge-strong bg-surface p-8 text-center">
      {icon}
      <h3 className="text-xl font-bold">{title}</h3>
      {message && <p className="max-w-sm text-muted">{message}</p>}
      {action}
    </div>
  );
}
