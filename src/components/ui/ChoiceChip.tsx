import { Check } from 'lucide-react';

interface ChoiceChipProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  multi?: boolean;
  fullWidth?: boolean;
}

export function ChoiceChip({
  label,
  selected,
  onClick,
  multi = false,
  fullWidth = false,
}: ChoiceChipProps) {
  return (
    <button
      type="button"
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      onClick={onClick}
      className={[
        'group inline-flex items-center justify-between gap-2.5 rounded-xl px-4 py-3 text-left text-sm font-medium transition-all duration-150 cursor-pointer',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]',
        fullWidth ? 'w-full' : '',
        selected
          ? 'bg-[#D3E3FD] text-[#041E49] border border-[#0B57D0]'
          : 'bg-white text-[#1F1F1F] border border-[#E3E3E3] hover:bg-[#F8FAFD] hover:border-[#747775]',
      ].join(' ')}
    >
      <span className="leading-snug">{label}</span>
      {selected && (
        <span
          aria-hidden="true"
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B57D0] text-white"
        >
          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
        </span>
      )}
    </button>
  );
}
