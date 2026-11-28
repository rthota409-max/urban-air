import { Lock } from 'lucide-react';
import { HEALTH_SENSITIVITY_OPTIONS } from '../../constants/onboardingOptions';
import type { HealthSensitivity } from '../../types/profile';
import { ChoiceChip } from '../ui/ChoiceChip';

interface StepHealthSensitivitiesProps {
  selected: HealthSensitivity[];
  onToggle: (option: HealthSensitivity) => void;
}

export function StepHealthSensitivities({
  selected,
  onToggle,
}: StepHealthSensitivitiesProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h1 className="text-[22px] font-medium leading-7 tracking-[-0.01em] text-[#1F1F1F]">
          Do you have any health conditions affected by air quality?
        </h1>
        <p className="text-sm leading-5 text-[#444746]">
          Select all that apply so we can personalize your AQI alerts.
        </p>
      </div>

      <div
        role="group"
        aria-label="Health sensitivities"
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
      >
        {HEALTH_SENSITIVITY_OPTIONS.map((option) => (
          <ChoiceChip
            key={option}
            label={option}
            multi
            fullWidth
            selected={selected.includes(option)}
            onClick={() => onToggle(option)}
          />
        ))}
      </div>

      <p className="flex items-center gap-1.5 pt-1 text-xs text-[#444746]">
        <Lock className="h-3.5 w-3.5 shrink-0 text-[#0B57D0]" />
        <span>
          Your health and location preferences are stored locally in your
          browser and can be edited or cleared anytime.
        </span>
      </p>
    </div>
  );
}
