import type { ButtonHTMLAttributes } from 'react';

type Tone = 'primary' | 'plain' | 'danger' | 'ghost';

const TONES: Record<Tone, string> = {
  primary: 'bg-lamp text-ink hover:bg-lamp-bright shadow-[0_2px_0_var(--color-lamp-deep)]',
  plain: 'bg-control text-paper hover:bg-control-hover',
  danger: 'bg-alarm text-ink hover:brightness-110',
  ghost: 'text-mist hover:bg-control hover:text-paper',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: Tone;
  size?: 'sm' | 'md' | 'lg';
}

const SIZES = {
  sm: 'min-h-8 px-2.5 text-sm gap-1.5',
  md: 'min-h-10 px-4 gap-2',
  lg: 'min-h-12 px-6 text-lg gap-2.5',
};

export function Button({ tone = 'plain', size = 'md', className = '', ...props }: Props) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex cursor-pointer items-center justify-center rounded-lg font-semibold whitespace-nowrap transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none ${TONES[tone]} ${SIZES[size]} ${className}`}
    />
  );
}
