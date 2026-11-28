import { describe, expect, it } from 'vitest';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import { EMPTY_ONBOARDING_DRAFT } from '../../services/profileStorage';
import {
  isOnboardingStepValid,
  toggleHealthSensitivity,
  validateAge,
  validateFullName,
} from '../validation';

describe('validation utilities', () => {
  it('validates age boundaries and non-integer inputs', () => {
    expect(validateAge('')).toBe('Age is required.');
    expect(validateAge('25')).toBeNull();
    expect(validateAge('12.5')).toContain('valid age');
    expect(validateAge('200')).toContain('valid age');
  });

  it('validates full name presence', () => {
    expect(validateFullName('   ')).toBe('Full name is required.');
    expect(validateFullName('Riya Sharma')).toBeNull();
  });

  it('validates each onboarding step cleanly', () => {
    const draft = { ...EMPTY_ONBOARDING_DRAFT };
    expect(isOnboardingStepValid(1, draft)).toBe(false);
    expect(isOnboardingStepValid(1, { ...draft, profession: 'Student' })).toBe(
      true
    );

    expect(
      isOnboardingStepValid(2, {
        ...draft,
        profession: 'Student',
        commuteMode: 'Car / Cab',
        outdoorSports: 'Yes',
      })
    ).toBe(true);

    expect(
      isOnboardingStepValid(2, {
        ...draft,
        profession: 'Office / Indoor Worker',
        maritalStatus: 'Married',
        hasChildren: 'No',
        commuteMode: 'Car / Cab',
      })
    ).toBe(true);

    expect(
      isOnboardingStepValid(3, {
        ...draft,
        healthSensitivities: ['Asthma'],
      })
    ).toBe(true);

    expect(
      isOnboardingStepValid(4, {
        ...draft,
        fullName: 'Riya',
        age: '29',
      })
    ).toBe(true);

    expect(
      isOnboardingStepValid(5, {
        ...draft,
        locationPreference: 'while_using',
      })
    ).toBe(true);

    expect(isOnboardingStepValid(99, draft)).toBe(false);
  });

  it('enforces mutual exclusion for None health sensitivity option', () => {
    let selected = toggleHealthSensitivity([], 'Asthma');
    expect(selected).toEqual(['Asthma']);

    selected = toggleHealthSensitivity(selected, NONE_HEALTH_OPTION);
    expect(selected).toEqual([NONE_HEALTH_OPTION]);

    selected = toggleHealthSensitivity(selected, 'COPD / Chronic Bronchitis');
    expect(selected).toEqual(['COPD / Chronic Bronchitis']);

    selected = toggleHealthSensitivity(selected, 'COPD / Chronic Bronchitis');
    expect(selected).toEqual([]);
  });
});
