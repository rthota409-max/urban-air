import { useEffect, useRef, useState } from 'react';
import { Pencil, X } from 'lucide-react';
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
import { captureBrowserLocation } from '../../services/profileStorage';
import type {
  ChildrenStatus,
  CommuteMode,
  HealthSensitivity,
  LocationPreference,
  MaritalStatus,
  ProfessionOption,
  UserProfile,
  YesNoOption,
} from '../../types/profile';
import {
  toggleHealthSensitivity,
  validateAge,
  validateFullName,
} from '../../utils/validation';
import { Button } from '../ui/Button';
import { ChoiceChip } from '../ui/ChoiceChip';
import { OutlinedInput } from '../ui/OutlinedInput';
import { ProfileSummaryView } from './ProfileSummaryView';

interface ProfileModalProps {
  profile: UserProfile;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: UserProfile) => void;
  onResetProfile: () => void;
}

interface EditFormState {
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

function toEditState(profile: UserProfile): EditFormState {
  return {
    fullName: profile.fullName,
    age: String(profile.age),
    profession: profile.profession,
    maritalStatus: profile.maritalStatus ?? null,
    hasChildren: profile.hasChildren ?? null,
    commuteMode: profile.commuteMode ?? null,
    outdoorSports: profile.outdoorSports ?? null,
    hasAirPurifier: profile.hasAirPurifier ?? null,
    healthSensitivities: [...profile.healthSensitivities],
    locationPreference: profile.location.preference,
  };
}

export function ProfileModal({
  profile,
  isOpen,
  onClose,
  onSave,
  onResetProfile,
}: ProfileModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<EditFormState>(() => toEditState(profile));
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshingLoc, setIsRefreshingLoc] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setForm(toEditState(profile));
      setIsEditing(false);
      setConfirmReset(false);
      window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [isOpen, profile]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const initial = profile.fullName.trim().charAt(0).toUpperCase() || 'U';
  const nameError = validateFullName(form.fullName);
  const ageError = validateAge(form.age);
  const isFormStudent = form.profession === 'Student';
  const householdValid = isFormStudent
    ? form.outdoorSports === 'Yes' || form.outdoorSports === 'No'
    : form.maritalStatus === 'Single' ||
      (form.maritalStatus === 'Married' &&
        (form.hasChildren === 'Yes' || form.hasChildren === 'No'));
  const healthValid = form.healthSensitivities.length > 0;
  const isFormValid = !nameError && !ageError && householdValid && healthValid;

  const locationMeta = LOCATION_PREFERENCE_OPTIONS.find(
    (item) => item.value === profile.location.preference
  );

  const handleCancelEdit = () => {
    setForm(toEditState(profile));
    setIsEditing(false);
  };

  const handleRefreshLocation = async () => {
    if (isRefreshingLoc) return;
    setIsRefreshingLoc(true);
    const captured = await captureBrowserLocation(profile.location.preference);
    const now = new Date().toISOString();
    const updated: UserProfile = {
      ...profile,
      location: {
        ...profile.location,
        ...captured,
        updatedAt: now,
        sourceMode: captured.status === 'granted' ? 'gps' : 'ip',
      },
      updatedAt: now,
    };
    setIsRefreshingLoc(false);
    onSave(updated);
  };

  const handleSave = async () => {
    if (!isFormValid || isSaving) return;
    setIsSaving(true);
    const now = new Date().toISOString();

    let nextLocation = {
      ...profile.location,
      preference: form.locationPreference,
    };

    if (
      form.locationPreference !== profile.location.preference ||
      (profile.location.status !== 'granted' &&
        profile.location.sourceMode !== 'manual')
    ) {
      const captured = await captureBrowserLocation(form.locationPreference);
      if (captured.status === 'granted' || !profile.location.coordinates) {
        nextLocation = {
          ...profile.location,
          ...captured,
          updatedAt: now,
          sourceMode: captured.status === 'granted' ? 'gps' : 'ip',
        };
      }
    }

    const updated: UserProfile = {
      ...profile,
      fullName: form.fullName.trim(),
      age: Number(form.age.trim()),
      profession: form.profession,
      maritalStatus: isFormStudent ? null : form.maritalStatus,
      hasChildren:
        !isFormStudent && form.maritalStatus === 'Married'
          ? form.hasChildren
          : null,
      commuteMode: form.commuteMode,
      outdoorSports: isFormStudent ? form.outdoorSports : null,
      hasAirPurifier: form.hasAirPurifier,
      healthSensitivities: form.healthSensitivities,
      location: nextLocation,
      updatedAt: now,
    };

    setIsSaving(false);
    setIsEditing(false);
    onSave(updated);
  };

  const hasResolvedCoords = profile.location.coordinates !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1F]/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-[600px] flex-col overflow-hidden rounded-[28px] border border-[#E3E3E3] bg-white">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#E3E3E3] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0B57D0] text-base font-medium text-white">
              {initial}
            </div>
            <div>
              <h2
                id="profile-modal-title"
                className="text-base font-medium text-[#1F1F1F]"
              >
                {isEditing ? 'Edit Urban Air Profile' : profile.fullName}
              </h2>
              <p className="text-xs text-[#444746]">
                {isEditing
                  ? 'Update your personal, health, and location preferences'
                  : 'Urban Air Account'}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close profile dialog"
            className="rounded-full p-2 text-[#444746] transition-colors hover:bg-[#F0F4F9] hover:text-[#1F1F1F] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {!isEditing ? (
            <ProfileSummaryView
              profile={profile}
              locationMeta={locationMeta ?? null}
              hasResolvedCoords={hasResolvedCoords}
              isRefreshingLoc={isRefreshingLoc}
              onRefreshLocation={() => void handleRefreshLocation()}
              confirmReset={confirmReset}
              onSetConfirmReset={setConfirmReset}
              onResetProfile={onResetProfile}
            />
          ) : (
            <div className="space-y-6">
              {/* Personal Info Edit */}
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

              {/* Profession Edit */}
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
                          hasChildren:
                            option === 'Student' ? null : prev.hasChildren,
                          outdoorSports:
                            option === 'Student' ? prev.outdoorSports : null,
                        }))
                      }
                      fullWidth
                    />
                  ))}
                </div>
              </section>

              {/* Context-Aware Household / Student Activities + Commute + Air Purifier */}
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
                        Please complete your marital status and children
                        selection.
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
                        Please select whether you participate in outdoor sports
                        or activities.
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

              {/* Health Sensitivities Edit */}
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
                    Select at least one option (or &quot;None of the
                    above&quot;).
                  </p>
                )}
              </section>

              {/* Location Preference Edit */}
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
                          <p className="text-xs opacity-80">
                            {option.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#E3E3E3] px-6 py-4">
          {!isEditing ? (
            <>
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
              <Button variant="primary" onClick={() => setIsEditing(true)}>
                <Pencil className="h-4 w-4" />
                Edit Profile
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                onClick={handleCancelEdit}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSave}
                disabled={!isFormValid || isSaving}
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
