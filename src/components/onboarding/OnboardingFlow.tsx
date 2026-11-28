import { useState } from 'react';
import { Search, Check, MapPin } from 'lucide-react';
import type { AutocompleteLocation } from '../../services/geoapifyService';
import { searchLocationAutocomplete } from '../../services/geoapifyService';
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
import { StepPersonalDetails } from './StepPersonalDetails';
import { StepProfession } from './StepProfession';

const TOTAL_STEPS = 4;

interface OnboardingFlowProps {
  onComplete: (profile: UserProfile) => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [step, setStep] = useState<number>(1);
  const [draft, setDraft] = useState<OnboardingDraft>(() => {
    return profileRepository.getDraft() ?? EMPTY_ONBOARDING_DRAFT;
  });
  // Manual city fallback (shown if GPS is denied after finish)
  const [manualLocation, setManualLocation] =
    useState<AutocompleteLocation | null>(null);
  const [locationDenied, setLocationDenied] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [citySuggestions, setCitySuggestions] = useState<
    AutocompleteLocation[]
  >([]);
  const [isSearchingCity, setIsSearchingCity] = useState(false);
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
      healthSensitivities: toggleHealthSensitivity(
        prev.healthSensitivities,
        option
      ),
    }));
  };

  // When location is denied and user is picking a city manually
  const canProceed = locationDenied
    ? manualLocation !== null
    : isOnboardingStepValid(step, draft);
  const progressPercent = (step / TOTAL_STEPS) * 100;

  const handleCitySearch = async (q: string) => {
    setCityQuery(q);
    setManualLocation(null);
    if (q.trim().length < 2) {
      setCitySuggestions([]);
      return;
    }
    setIsSearchingCity(true);
    try {
      const results = await searchLocationAutocomplete(q);
      setCitySuggestions(results);
    } catch {
      /* ignore */
    } finally {
      setIsSearchingCity(false);
    }
  };

  const handleNext = () => {
    if (!canProceed || step >= TOTAL_STEPS) return;
    setStep((s) => s + 1);
  };

  const handleBack = () => {
    if (locationDenied) {
      setLocationDenied(false);
      return;
    }
    if (step <= 1 || isFinishing) return;
    setStep((s) => s - 1);
  };

  const handleSkipSetup = () => {
    if (isFinishing) return;
    const now = new Date().toISOString();
    const quickProfile: UserProfile = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `ua-${Date.now()}`,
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
        preference: 'while_using',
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
    profileRepository.saveProfile(quickProfile);
    profileRepository.clearDraft();
    onComplete(quickProfile);
  };

  const finishWithLocation = async (locationState: LocationState) => {
    const now = new Date().toISOString();
    const isStudent = draft.profession === 'Student';
    const newProfile: UserProfile = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `ua-${Date.now()}`,
      fullName: draft.fullName.trim(),
      age: Number(draft.age.trim()),
      profession: draft.profession!,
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

  const handleFinish = async () => {
    if (isFinishing || !draft.profession) return;
    const isStudent = draft.profession === 'Student';
    if (!isStudent && !draft.maritalStatus) return;

    // If user already picked a city manually (after denial)
    if (locationDenied && manualLocation) {
      setIsFinishing(true);
      const now = new Date().toISOString();
      await finishWithLocation({
        preference: 'while_using',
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
      });
      return;
    }

    setIsFinishing(true);
    // Request live GPS — browser will show native permission prompt
    const captured = await captureBrowserLocation('while_using');
    const now = new Date().toISOString();

    if (captured.status === 'granted') {
      await finishWithLocation({
        ...captured,
        updatedAt: now,
        sourceMode: 'gps',
      });
    } else {
      // GPS denied — show city picker instead of crashing
      setIsFinishing(false);
      setLocationDenied(true);
    }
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
            style={{ width: `${locationDenied ? 100 : progressPercent}%` }}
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
                {locationDenied
                  ? 'Set your city'
                  : `Step ${step} of ${TOTAL_STEPS}`}
              </span>
            </div>

            {/* Step Content */}
            <div>
              {/* GPS denied — city picker fallback */}
              {locationDenied && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <h1 className="text-[22px] font-medium leading-7 tracking-[-0.01em] text-[#1F1F1F]">
                      Enter your city
                    </h1>
                    <p className="text-sm leading-5 text-[#444746]">
                      Location access was denied. Search for your city to get
                      local air quality data.
                    </p>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#747775]" />
                    <input
                      type="text"
                      value={cityQuery}
                      onChange={(e) => handleCitySearch(e.target.value)}
                      placeholder="e.g., Mysuru, Bengaluru, Delhi"
                      autoFocus
                      className="w-full rounded-xl border border-[#747775] bg-white py-2.5 pl-9 pr-3 text-sm text-[#1F1F1F] placeholder:text-[#747775] focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]"
                    />
                  </div>

                  {isSearchingCity && (
                    <p className="text-xs text-[#444746]">
                      Searching locations…
                    </p>
                  )}

                  {citySuggestions.length > 0 && !manualLocation && (
                    <ul className="max-h-44 divide-y divide-[#E3E3E3] overflow-y-auto rounded-xl border border-[#E3E3E3] bg-white shadow-sm">
                      {citySuggestions.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setCityQuery(item.label);
                              setCitySuggestions([]);
                              setManualLocation(item);
                            }}
                            className="flex w-full items-center px-3 py-2.5 text-left text-sm text-[#1F1F1F] hover:bg-[#F0F4F9] cursor-pointer"
                          >
                            <MapPin className="mr-2 h-3.5 w-3.5 shrink-0 text-[#0B57D0]" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {manualLocation && (
                    <p className="flex items-center gap-1.5 text-sm font-medium text-[#137333]">
                      <Check className="h-4 w-4" />
                      {manualLocation.city} selected
                    </p>
                  )}
                </div>
              )}

              {!locationDenied && step === 1 && (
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

              {!locationDenied && step === 2 && (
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

              {!locationDenied && step === 3 && (
                <StepHealthSensitivities
                  selected={draft.healthSensitivities}
                  onToggle={handleHealthToggle}
                />
              )}

              {!locationDenied && step === 4 && (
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
            </div>
          </div>

          {/* Footer Navigation */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 pt-2">
            <div>
              {locationDenied ? (
                <Button variant="ghost" onClick={handleBack}>
                  Back
                </Button>
              ) : step > 1 ? (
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
                  onClick={handleSkipSetup}
                  className="text-xs font-medium text-[#0B57D0] hover:underline cursor-pointer"
                >
                  Skip setup &amp; preview Delhi Winter Smog
                </button>
              )}
            </div>

            <div>
              {!locationDenied && step < TOTAL_STEPS ? (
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
                  disabled={
                    locationDenied
                      ? !manualLocation
                      : !canProceed || isFinishing
                  }
                >
                  {isFinishing ? 'Getting location…' : 'Finish Setup'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
