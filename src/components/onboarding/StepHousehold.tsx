import {
  CHILDREN_OPTIONS,
  MARITAL_STATUS_OPTIONS,
} from '../../constants/onboardingOptions';
import type { ChildrenStatus, MaritalStatus } from '../../types/profile';
import { ChoiceChip } from '../ui/ChoiceChip';

interface StepHouseholdProps {
  maritalStatus: MaritalStatus | null;
  hasChildren: ChildrenStatus | null;
  onChangeMaritalStatus: (status: MaritalStatus) => void;
  onChangeHasChildren: (children: ChildrenStatus) => void;
}

export function StepHousehold({
  maritalStatus,
  hasChildren,
  onChangeMaritalStatus,
  onChangeHasChildren,
}: StepHouseholdProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[22px] font-medium leading-7 tracking-[-0.01em] text-[#1F1F1F]">
          What is your marital status?
        </h1>
        <p className="text-sm leading-5 text-[#444746]">
          Used to tailor household air quality advisories.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Marital status"
        className="grid grid-cols-2 gap-3"
      >
        {MARITAL_STATUS_OPTIONS.map((option) => (
          <ChoiceChip
            key={option}
            label={option}
            selected={maritalStatus === option}
            onClick={() => onChangeMaritalStatus(option)}
            fullWidth
          />
        ))}
      </div>

      {maritalStatus === 'Married' && (
        <div className="animate-reveal space-y-3 border-t border-[#E3E3E3] pt-5">
          <p className="text-base font-medium text-[#1F1F1F]">
            Do you have children?
          </p>
          <div
            role="radiogroup"
            aria-label="Do you have children?"
            className="grid grid-cols-2 gap-3"
          >
            {CHILDREN_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                label={option}
                selected={hasChildren === option}
                onClick={() => onChangeHasChildren(option)}
                fullWidth
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
