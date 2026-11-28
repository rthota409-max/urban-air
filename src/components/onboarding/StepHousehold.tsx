import {
  CHILDREN_OPTIONS,
  COMMUTE_MODE_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  YES_NO_OPTIONS,
} from '../../constants/onboardingOptions';
import type {
  ChildrenStatus,
  CommuteMode,
  MaritalStatus,
  ProfessionOption,
  YesNoOption,
} from '../../types/profile';
import { ChoiceChip } from '../ui/ChoiceChip';

interface StepHouseholdProps {
  profession: ProfessionOption | null;
  maritalStatus: MaritalStatus | null;
  hasChildren: ChildrenStatus | null;
  commuteMode: CommuteMode | null;
  outdoorSports: YesNoOption | null;
  hasAirPurifier: YesNoOption | null;
  onChangeMaritalStatus: (status: MaritalStatus) => void;
  onChangeHasChildren: (children: ChildrenStatus) => void;
  onChangeCommuteMode: (mode: CommuteMode) => void;
  onChangeOutdoorSports: (val: YesNoOption) => void;
  onChangeHasAirPurifier: (val: YesNoOption) => void;
}

export function StepHousehold({
  profession,
  maritalStatus,
  hasChildren,
  commuteMode,
  outdoorSports,
  hasAirPurifier,
  onChangeMaritalStatus,
  onChangeHasChildren,
  onChangeCommuteMode,
  onChangeOutdoorSports,
  onChangeHasAirPurifier,
}: StepHouseholdProps) {
  const isStudent = profession === 'Student';

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h1 className="text-[22px] font-medium leading-7 tracking-[-0.01em] text-[#1F1F1F]">
          {isStudent
            ? 'Campus commute & outdoor activity'
            : 'Household & commute details'}
        </h1>
        <p className="text-sm leading-5 text-[#444746]">
          {isStudent
            ? 'Helps tailor mask, sports, and commute advice for your school or college day.'
            : 'Helps tailor household and daily travel air quality advisories.'}
        </p>
      </div>

      {!isStudent ? (
        <>
          {/* Marital Status */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#1F1F1F]">
              What is your marital status?
            </p>
            <div
              role="radiogroup"
              aria-label="Marital status"
              className="grid grid-cols-2 gap-2.5"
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
          </div>

          {maritalStatus === 'Married' && (
            <div className="animate-reveal space-y-2 border-t border-[#E3E3E3] pt-4">
              <p className="text-sm font-medium text-[#1F1F1F]">
                Do you have children?
              </p>
              <div
                role="radiogroup"
                aria-label="Do you have children?"
                className="grid grid-cols-2 gap-2.5"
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
        </>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#1F1F1F]">
            Do you participate in outdoor sports or campus activities?
          </p>
          <div
            role="radiogroup"
            aria-label="Outdoor sports or campus activities"
            className="grid grid-cols-2 gap-2.5"
          >
            {YES_NO_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                label={option}
                selected={outdoorSports === option}
                onClick={() => onChangeOutdoorSports(option)}
                fullWidth
              />
            ))}
          </div>
        </div>
      )}

      {/* Primary Commute Mode */}
      <div className="space-y-2 border-t border-[#E3E3E3] pt-4">
        <p className="text-sm font-medium text-[#1F1F1F]">
          {isStudent
            ? 'How do you usually travel to school or college?'
            : 'How do you usually commute or travel?'}
        </p>
        <div
          role="radiogroup"
          aria-label="Primary commute mode"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        >
          {COMMUTE_MODE_OPTIONS.map((option) => (
            <ChoiceChip
              key={option}
              label={option}
              selected={commuteMode === option}
              onClick={() => onChangeCommuteMode(option)}
              fullWidth
            />
          ))}
        </div>
      </div>

      {/* Optional Home Air Purifier */}
      <div className="space-y-2 border-t border-[#E3E3E3] pt-4">
        <p className="text-sm font-medium text-[#1F1F1F]">
          Do you use an air purifier at home?{' '}
          <span className="font-normal text-[#444746]">(Optional)</span>
        </p>
        <div
          role="radiogroup"
          aria-label="Home air purifier"
          className="grid grid-cols-2 gap-2.5"
        >
          {YES_NO_OPTIONS.map((option) => (
            <ChoiceChip
              key={option}
              label={option}
              selected={hasAirPurifier === option}
              onClick={() => onChangeHasAirPurifier(option)}
              fullWidth
            />
          ))}
        </div>
      </div>
    </div>
  );
}
