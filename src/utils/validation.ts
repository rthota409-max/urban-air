import {
  AGE_MAX,
  AGE_MIN,
  NONE_HEALTH_OPTION,
} from '../constants/onboardingOptions';
import type { HealthSensitivity, OnboardingDraft } from '../types/profile';

export function validateAge(ageValue: string): string | null {
  const trimmed = ageValue.trim();
  if (!trimmed) {
    return 'Age is required.';
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < AGE_MIN || parsed > AGE_MAX) {
    return `Enter a valid age between ${AGE_MIN} and ${AGE_MAX}.`;
  }
  return null;
}

export function validateFullName(name: string): string | null {
  if (!name.trim()) {
    return 'Full name is required.';
  }
  return null;
}

export function isOnboardingStepValid(
  step: number,
  draft: OnboardingDraft
): boolean {
  switch (step) {
    case 1:
      return draft.profession !== null;
    case 2:
      if (draft.profession === 'Student') {
        return (
          draft.commuteMode !== null &&
          (draft.outdoorSports === 'Yes' || draft.outdoorSports === 'No')
        );
      }
      if (draft.maritalStatus === 'Single') {
        return draft.commuteMode !== null;
      }
      if (draft.maritalStatus === 'Married') {
        return (
          (draft.hasChildren === 'Yes' || draft.hasChildren === 'No') &&
          draft.commuteMode !== null
        );
      }
      return false;
    case 3:
      return draft.healthSensitivities.length > 0;
    case 4:
      return (
        validateFullName(draft.fullName) === null &&
        validateAge(draft.age) === null
      );
    case 5:
      return draft.locationPreference !== null;
    default:
      return false;
  }
}

/**
 * Toggles a health sensitivity option while enforcing mutual exclusion
 * with "None of the above".
 */
export function toggleHealthSensitivity(
  current: HealthSensitivity[],
  option: HealthSensitivity
): HealthSensitivity[] {
  if (option === NONE_HEALTH_OPTION) {
    return current.includes(NONE_HEALTH_OPTION) ? [] : [NONE_HEALTH_OPTION];
  }

  const withoutNone = current.filter((item) => item !== NONE_HEALTH_OPTION);
  if (withoutNone.includes(option)) {
    return withoutNone.filter((item) => item !== option);
  }
  return [...withoutNone, option];
}
