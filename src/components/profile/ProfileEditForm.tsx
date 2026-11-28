import type { Dispatch, SetStateAction } from 'react';
import {
  AGE_MAX,
  AGE_MIN,
  CHILDREN_OPTIONS,
  COMMUTE_MODE_OPTIONS,
  HEALTH_SENSITIVITY_OPTIONS,
  LOCATION_PREFERENCE_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  PROFESSION_OPTIONS,
  YES_NO_OPTIONS,
} from '../../constants/onboardingOptions';
import type {
  ChildrenStatus,
  CommuteMode,
  HealthSensitivity,
  LocationPreference,
  MaritalStatus,
  ProfessionOption,
  YesNoOption,
} from '../../types/profile';
import { toggleHealthSensitivity } from '../../utils/validation';
import { ChoiceChip } from '../ui/ChoiceChip';
import { OutlinedInput } from '../ui/OutlinedInput';

export interface EditFormState {
  fullName: string;
  age: string;
  profession: ProfessionOption;
  maritalStatus: MaritalStatus | null;
  hasChildren: ChildrenStatus | null;
  commuteMode: CommuteMode | null;
  outdoorSports: YesNoOption | null;
  hasAirPurifier: YesNoOption | null;
  healthSensitivities: HealthSensitivity[];
  locationPreference: LocationPreference;
}

interface ProfileEditFormProps {
  form: EditFormState;
  setForm: Dispatch<SetStateAction<EditFormState>>;
  nameError: string | null;
  ageError: string | null;
  isFormStudent: boolean;
  householdValid: boolean;
  healthValid: boolean;
}

/** Editable profile form sections inside ProfileModal. */
export function ProfileEditForm({
  form,
  setForm,
  nameError,
  ageError,
  isFormStudent,
  householdValid,
  healthValid,
}: ProfileEditFormProps) {
  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
          Personal Info
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <OutlinedInput
            id="edit-full-name"
            label="Full Name"
            type="text"
            value={form.fullName}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, fullName: e.target.value }))
            }
            error={nameError}
            required
          />
          <OutlinedInput
            id="edit-age"
            label="Age"
            type="number"
            min={AGE_MIN}
            max={AGE_MAX}
            value={form.age}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, age: e.target.value }))
            }
            error={ageError}
            required
          />
        </div>
      </section>

      <section className="space-y-3 border-t border-[#E3E3E3] pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
          Daily Routine
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PROFESSION_OPTIONS.map((option) => (
            <ChoiceChip
              key={option}
              label={option}
              selected={form.profession === option}
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  profession: option,
                  maritalStatus:
                    option === 'Student' ? null : prev.maritalStatus,
                  hasChildren: option === 'Student' ? null : prev.hasChildren,
                  outdoorSports:
                    option === 'Student' ? prev.outdoorSports : null,
                }))
              }
              fullWidth
            />
          ))}
        </div>
      </section>

      <section className="space-y-4 border-t border-[#E3E3E3] pt-5">
        {!isFormStudent ? (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
              Household
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {MARITAL_STATUS_OPTIONS.map((option) => (
                <ChoiceChip
                  key={option}
                  label={option}
                  selected={form.maritalStatus === option}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      maritalStatus: option,
                      hasChildren:
                        option === 'Single' ? null : prev.hasChildren,
                    }))
                  }
                  fullWidth
                />
              ))}
            </div>

            {form.maritalStatus === 'Married' && (
              <div className="animate-reveal space-y-2 pt-1">
                <p className="text-sm font-medium text-[#1F1F1F]">
                  Do you have children?
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {CHILDREN_OPTIONS.map((option) => (
                    <ChoiceChip
                      key={option}
                      label={option}
                      selected={form.hasChildren === option}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          hasChildren: option,
                        }))
                      }
                      fullWidth
                    />
                  ))}
                </div>
              </div>
            )}
            {!householdValid && (
              <p className="text-xs text-[#B3261E]">
                Please complete your marital status and children selection.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
              Outdoor Sports / Campus Activities
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {YES_NO_OPTIONS.map((option) => (
                <ChoiceChip
                  key={option}
                  label={option}
                  selected={form.outdoorSports === option}
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      outdoorSports: option,
                    }))
                  }
                  fullWidth
                />
              ))}
            </div>
            {!householdValid && (
              <p className="text-xs text-[#B3261E]">
                Please select whether you participate in outdoor sports or
                activities.
              </p>
            )}
          </div>
        )}

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
            Commute Mode
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {COMMUTE_MODE_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                label={option}
                selected={form.commuteMode === option}
                onClick={() =>
                  setForm((prev) => ({ ...prev, commuteMode: option }))
                }
                fullWidth
              />
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
            Home Air Purifier
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            {YES_NO_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                label={option}
                selected={form.hasAirPurifier === option}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    hasAirPurifier: option,
                  }))
                }
                fullWidth
              />
            ))}
          </div>
        </div>
      </section>

      <section className="space-y-3 border-t border-[#E3E3E3] pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
          Health Sensitivities
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {HEALTH_SENSITIVITY_OPTIONS.map((option) => (
            <ChoiceChip
              key={option}
              label={option}
              multi
              fullWidth
              selected={form.healthSensitivities.includes(option)}
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  healthSensitivities: toggleHealthSensitivity(
                    prev.healthSensitivities,
                    option
                  ),
                }))
              }
            />
          ))}
        </div>
        {!healthValid && (
          <p className="text-xs text-[#B3261E]">
            Select at least one option (or &quot;None of the above&quot;).
          </p>
        )}
      </section>

      <section className="space-y-3 border-t border-[#E3E3E3] pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
          Location Access
        </h3>
        <div className="space-y-2.5">
          {LOCATION_PREFERENCE_OPTIONS.map((option) => {
            const selected = form.locationPreference === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    locationPreference: option.value,
                  }))
                }
                className={[
                  'flex w-full items-start gap-3 rounded-xl p-3.5 text-left transition-all duration-150 cursor-pointer',
                  selected
                    ? 'bg-[#D3E3FD] text-[#041E49] border border-[#0B57D0]'
                    : 'bg-white text-[#1F1F1F] border border-[#E3E3E3] hover:bg-[#F8FAFD]',
                ].join(' ')}
              >
                <span
                  aria-hidden="true"
                  className={[
                    'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2',
                    selected ? 'border-[#0B57D0]' : 'border-[#747775]',
                  ].join(' ')}
                >
                  {selected && (
                    <span className="h-2 w-2 rounded-full bg-[#0B57D0]" />
                  )}
                </span>
                <div>
                  <p className="text-sm font-medium">{option.title}</p>
                  <p className="text-xs opacity-80">{option.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
