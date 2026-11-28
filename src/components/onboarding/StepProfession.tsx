import { PROFESSION_OPTIONS } from '../../constants/onboardingOptions';
import type { ProfessionOption } from '../../types/profile';
import { ChoiceChip } from '../ui/ChoiceChip';

interface StepProfessionProps {
  value: ProfessionOption | null;
  onChange: (value: ProfessionOption) => void;
}

export function StepProfession({ value, onChange }: StepProfessionProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[22px] font-medium leading-7 tracking-[-0.01em] text-[#1F1F1F]">
          What best describes your daily routine?
        </h1>
        <p className="text-sm leading-5 text-[#444746]">
          Helps us estimate your daily outdoor air exposure.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Daily routine"
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
      >
        {PROFESSION_OPTIONS.map((option) => (
          <ChoiceChip
            key={option}
            label={option}
            selected={value === option}
            onClick={() => onChange(option)}
            fullWidth
          />
        ))}
      </div>
    </div>
  );
}
