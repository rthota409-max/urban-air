import type { InputHTMLAttributes } from 'react';

interface OutlinedInputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  error?: string | null;
  helperText?: string;
}

export function OutlinedInput({
  id,
  label,
  error,
  helperText,
  className = '',
  ...rest
}: OutlinedInputProps) {
  return (
    <div className="w-full">
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-[#444746]"
      >
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${id}-error` : helperText ? `${id}-help` : undefined
        }
        className={[
          'w-full rounded-lg bg-white px-3.5 py-3 text-[15px] text-[#1F1F1F] placeholder:text-[#747775]',
          'border transition-colors duration-150 focus:outline-none',
          error
            ? 'border-[#B3261E] ring-1 ring-[#B3261E] focus:border-[#B3261E] focus:ring-2 focus:ring-[#B3261E]'
            : 'border-[#747775] focus:border-[#0B57D0] focus:ring-2 focus:ring-[#0B57D0]',
          className,
        ].join(' ')}
        {...rest}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-[#B3261E]">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${id}-help`} className="mt-1.5 text-xs text-[#444746]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
