import type { ReactNode } from 'react';

interface Props {
  title: string;
  message?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, message, icon, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border-2 border-dashed border-indigo-200 bg-white p-8 text-center">
      {icon}
      <h3 className="text-xl font-bold">{title}</h3>
      {message && <p className="max-w-sm text-slate-600">{message}</p>}
      {action}
    </div>
  );
}
