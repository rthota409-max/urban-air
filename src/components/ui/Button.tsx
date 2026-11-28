import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost' | 'outlined';
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0] cursor-pointer disabled:cursor-not-allowed';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#0B57D0] text-white hover:bg-[#0842A0] active:bg-[#062E6F] disabled:bg-[#E3E3E3] disabled:text-[#8E918F]',
    ghost:
      'bg-transparent text-[#0B57D0] hover:bg-[#0B57D0]/[0.08] active:bg-[#0B57D0]/[0.12] disabled:text-[#8E918F] disabled:hover:bg-transparent',
    outlined:
      'bg-white text-[#0B57D0] border border-[#747775] hover:bg-[#0B57D0]/[0.06] active:bg-[#0B57D0]/[0.1] disabled:border-[#E3E3E3] disabled:text-[#8E918F]',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      className={`${base} ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
