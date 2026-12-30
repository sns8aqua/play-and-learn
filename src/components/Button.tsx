import type { ButtonHTMLAttributes } from 'react';
import { useSound } from '@/platform/sound/useSound';

type Variant = 'primary' | 'secondary' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700',
  secondary: 'bg-surface text-brand-700 ring-2 ring-brand-500 hover:bg-brand-50',
  danger: 'bg-red-600 text-white hover:bg-red-700',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Skip the tap sound (the caller plays its own cue). */
  silent?: boolean;
}

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  silent = false,
  onClick,
  ...rest
}: Props) {
  const { play } = useSound();
  return (
    <button
      type={type}
      data-variant={variant}
      onClick={(e) => {
        if (!silent) play('tap');
        onClick?.(e);
      }}
      className={`inline-flex min-h-touch min-w-touch items-center justify-center gap-2 rounded-2xl px-5 font-display text-lg font-bold shadow-card pal-lift transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}
