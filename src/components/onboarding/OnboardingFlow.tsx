import { useState } from 'react';
import type { AutocompleteLocation } from '../../services/geoapifyService';
import {
  captureBrowserLocation,
  EMPTY_ONBOARDING_DRAFT,
  profileRepository,
} from '../../services/profileStorage';
import type {
  HealthSensitivity,
  LocationState,
  MaritalStatus,
  OnboardingDraft,
  UserProfile,
} from '../../types/profile';
import {
  isOnboardingStepValid,
  toggleHealthSensitivity,
} from '../../utils/validation';
import { Button } from '../ui/Button';
import { StepHealthSensitivities } from './StepHealthSensitivities';
import { StepHousehold } from './StepHousehold';
import { StepLocationAccess } from './StepLocationAccess';
import { StepPersonalDetails } from './StepPersonalDetails';
import { StepProfession } from './StepProfession';

const TOTAL_STEPS = 5;

interface OnboardingFlowProps {
  onComplete: (profile: UserProfile) => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [step, setStep] = useState<number>(1);
  const [draft, setDraft] = useState<OnboardingDraft>(() => {
    return profileRepository.getDraft() ?? EMPTY_ONBOARDING_DRAFT;
  });
  const [manualLocation, setManualLocation] =
    useState<AutocompleteLocation | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);

  const updateDraft = (updater: (prev: OnboardingDraft) => OnboardingDraft) => {
    setDraft((prev) => {
      const next = updater(prev);
      profileRepository.saveDraft(next);
      return next;
    });
  };

  const handleMaritalStatusChange = (status: MaritalStatus) => {
    updateDraft((prev) => ({
      ...prev,
      maritalStatus: status,
      hasChildren: status === 'Single' ? null : prev.hasChildren,
    }));
  };

  const handleHealthToggle = (option: HealthSensitivity) => {
    updateDraft((prev) => ({
      ...prev,
      healthSensitivities: toggleHealthSensitivity(prev.healthSensitivities, option),
    }));
  };

  const canProceed =
    step === 5
      ? draft.locationPreference !== null || manualLocation !== null
      : isOnboardingStepValid(step, draft);
  const progressPercent = (step / TOTAL_STEPS) * 100;

  const handleNext = () => {
    if (!canProceed || step >= TOTAL_STEPS) return;
    setStep((s) => s + 1);
  };

  const handleBack = () => {
    if (step <= 1 || isFinishing) return;
    setStep((s) => s - 1);
  };

  const handleSkipDemo = () => {
    if (isFinishing) return;
    const now = new Date().toISOString();
    const demoProfile: UserProfile = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `ua-demo-${Date.now()}`,
      fullName: 'Aarav Mehta',
      age: 34,
      profession: 'Daily Commuter / Driver',
      maritalStatus: 'Married',
      hasChildren: 'Yes',
      commuteMode: 'Two-Wheeler',
      outdoorSports: null,
      hasAirPurifier: 'No',
      healthSensitivities: ['Asthma'],
      location: {
        preference: 'always',
        status: 'granted',
        coordinates: {
          latitude: 28.6139,
          longitude: 77.209,
          capturedAt: now,
        },
        city: 'Delhi-NCR',
        stationName: 'Delhi-NCR (Winter Smog)',
        updatedAt: now,
        sourceMode: 'preset',
        statusNote: 'Preset city: Delhi-NCR (Winter Smog)',
      },
      createdAt: now,
      updatedAt: now,
    };

    profileRepository.saveProfile(demoProfile);
    profileRepository.clearDraft();
    onComplete(demoProfile);
  };

  const handleFinish = async () => {
    if (!canProceed || isFinishing || !draft.profession) {
      return;
    }
    const isStudent = draft.profession === 'Student';
    if (!isStudent && !draft.maritalStatus) {
      return;
    }

    setIsFinishing(true);
    const now = new Date().toISOString();

    let locationState: LocationState;
    if (manualLocation) {
      locationState = {
        preference: draft.locationPreference ?? 'while_using',
        status: 'granted',
        coordinates: {
          latitude: Number(manualLocation.lat.toFixed(5)),
          longitude: Number(manualLocation.lng.toFixed(5)),
          capturedAt: now,
        },
        city: manualLocation.city,
        stationName: manualLocation.label,
        updatedAt: now,
        sourceMode: 'manual',
        statusNote: `Manual location: ${manualLocation.city}`,
      };
    } else {
      const captured = await captureBrowserLocation(
        draft.locationPreference ?? 'while_using'
      );
      locationState = {
        ...captured,
        updatedAt: now,
        sourceMode: captured.status === 'granted' ? 'gps' : 'ip',
      };
    }

    const newProfile: UserProfile = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `ua-${Date.now()}`,
      fullName: draft.fullName.trim(),
      age: Number(draft.age.trim()),
      profession: draft.profession,
      maritalStatus: isStudent ? null : draft.maritalStatus,
      hasChildren:
        !isStudent && draft.maritalStatus === 'Married'
          ? draft.hasChildren
          : null,
      commuteMode: draft.commuteMode ?? null,
      outdoorSports: isStudent ? draft.outdoorSports : null,
      hasAirPurifier: draft.hasAirPurifier ?? null,
      healthSensitivities: draft.healthSensitivities,
      location: locationState,
      createdAt: now,
      updatedAt: now,
    };

    profileRepository.saveProfile(newProfile);
    profileRepository.clearDraft();
    setIsFinishing(false);
    onComplete(newProfile);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F0F4F9] px-4 py-8">
      <div className="w-full max-w-[520px] overflow-hidden rounded-[28px] border border-[#E3E3E3] bg-white">
        {/* Subtle linear progress bar */}
        <div
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={TOTAL_STEPS}
          aria-label={`Onboarding step ${step} of ${TOTAL_STEPS}`}
          className="h-1 w-full bg-[#E3E3E3]"
        >
          <div
            className="h-full bg-[#0B57D0] transition-all duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="flex min-h-[460px] flex-col justify-between p-7 sm:p-9">
          <div>
            {/* Wordmark + Step Indicator */}
            <div className="mb-6 flex items-center justify-between">
              <span className="text-base font-semibold tracking-[-0.01em] text-[#1F1F1F]">
                Urban <span className="text-[#0B57D0]">Air</span>
              </span>
              <span className="text-xs font-medium text-[#444746]">
                Step {step} of {TOTAL_STEPS}
              </span>
            </div>

            {/* Step Content */}
            <div>
              {step === 1 && (
                <StepProfession
                  value={draft.profession}
                  onChange={(profession) =>
                    updateDraft((prev) => ({
                      ...prev,
                      profession,
                      maritalStatus:
                        profession === 'Student' ? null : prev.maritalStatus,
                      hasChildren:
                        profession === 'Student' ? null : prev.hasChildren,
                      outdoorSports:
                        profession === 'Student' ? prev.outdoorSports : null,
                    }))
                  }
                />
              )}

              {step === 2 && (
                <StepHousehold
                  profession={draft.profession}
                  maritalStatus={draft.maritalStatus}
                  hasChildren={draft.hasChildren}
                  commuteMode={draft.commuteMode}
                  outdoorSports={draft.outdoorSports}
                  hasAirPurifier={draft.hasAirPurifier}
                  onChangeMaritalStatus={handleMaritalStatusChange}
                  onChangeHasChildren={(hasChildren) =>
                    updateDraft((prev) => ({ ...prev, hasChildren }))
                  }
                  onChangeCommuteMode={(commuteMode) =>
                    updateDraft((prev) => ({ ...prev, commuteMode }))
                  }
                  onChangeOutdoorSports={(outdoorSports) =>
                    updateDraft((prev) => ({ ...prev, outdoorSports }))
                  }
                  onChangeHasAirPurifier={(hasAirPurifier) =>
                    updateDraft((prev) => ({ ...prev, hasAirPurifier }))
                  }
                />
              )}

              {step === 3 && (
                <StepHealthSensitivities
                  selected={draft.healthSensitivities}
                  onToggle={handleHealthToggle}
                />
              )}

              {step === 4 && (
                <StepPersonalDetails
                  fullName={draft.fullName}
                  age={draft.age}
                  onChangeFullName={(fullName) =>
                    updateDraft((prev) => ({ ...prev, fullName }))
                  }
                  onChangeAge={(age) =>
                    updateDraft((prev) => ({ ...prev, age }))
                  }
                />
              )}

              {step === 5 && (
                <StepLocationAccess
                  value={draft.locationPreference}
                  manualLocation={manualLocation}
                  onChange={(locationPreference) =>
                    updateDraft((prev) => ({ ...prev, locationPreference }))
                  }
                  onSelectManualLocation={setManualLocation}
                />
              )}
            </div>
          </div>

          {/* Footer Navigation */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 pt-2">
            <div>
              {step > 1 ? (
                <Button
                  variant="ghost"
                  onClick={handleBack}
                  disabled={isFinishing}
                >
                  Back
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={handleSkipDemo}
                  className="text-xs font-medium text-[#0B57D0] hover:underline cursor-pointer"
                >
                  Skip setup &amp; preview Delhi Winter Smog
                </button>
              )}
            </div>

            <div>
              {step < TOTAL_STEPS ? (
                <Button
                  variant="primary"
                  onClick={handleNext}
                  disabled={!canProceed}
                >
                  Next
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={handleFinish}
                  disabled={!canProceed || isFinishing}
                >
                  {isFinishing ? 'Finishing Setup...' : 'Finish Setup'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
