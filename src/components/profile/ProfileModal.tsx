import { useEffect, useState } from 'react';
import { Lock, MapPin, Moon, Pencil, RefreshCw, Sun, Trash2, X } from 'lucide-react';
import {
  AGE_MAX,
  AGE_MIN,
  CHILDREN_OPTIONS,
  COMMUTE_MODE_OPTIONS,
  HEALTH_SENSITIVITY_OPTIONS,
  LOCATION_PREFERENCE_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  NONE_HEALTH_OPTION,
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
  ThemeMode,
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

interface ProfileModalProps {
  profile: UserProfile;
  isOpen: boolean;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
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
  theme,
  onChangeTheme,
  onClose,
  onSave,
  onResetProfile,
}: ProfileModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<EditFormState>(() => toEditState(profile));
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshingLoc, setIsRefreshingLoc] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(toEditState(profile));
      setIsEditing(false);
      setConfirmReset(false);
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
            <div className="space-y-5">
              {/* Personal Info */}
              <section className="rounded-2xl border border-[#E3E3E3] p-4 sm:p-5">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#444746]">
                  Personal Info
                </h3>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#444746]">Full Name</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#1F1F1F]">
                      {profile.fullName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#444746]">Age</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#1F1F1F]">
                      {profile.age} years
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Lifestyle & Household */}
              <section className="rounded-2xl border border-[#E3E3E3] p-4 sm:p-5">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#444746]">
                  Lifestyle &amp; Commute
                </h3>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#444746]">Daily Routine</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#1F1F1F]">
                      {profile.profession}
                    </dd>
                  </div>
                  {profile.commuteMode && (
                    <div>
                      <dt className="text-xs text-[#444746]">Commute Mode</dt>
                      <dd className="mt-0.5 text-sm font-medium text-[#1F1F1F]">
                        {profile.commuteMode}
                      </dd>
                    </div>
                  )}
                  {profile.profession === 'Student' ? (
                    profile.outdoorSports && (
                      <div>
                        <dt className="text-xs text-[#444746]">
                          Outdoor Sports / Activities
                        </dt>
                        <dd className="mt-0.5 text-sm font-medium text-[#1F1F1F]">
                          {profile.outdoorSports}
                        </dd>
                      </div>
                    )
                  ) : (
                    <>
                      {profile.maritalStatus && (
                        <div>
                          <dt className="text-xs text-[#444746]">
                            Marital Status
                          </dt>
                          <dd className="mt-0.5 text-sm font-medium text-[#1F1F1F]">
                            {profile.maritalStatus}
                          </dd>
                        </div>
                      )}
                      {profile.maritalStatus === 'Married' && (
                        <div>
                          <dt className="text-xs text-[#444746]">Children</dt>
                          <dd className="mt-0.5 text-sm font-medium text-[#1F1F1F]">
                            {profile.hasChildren ?? 'Not specified'}
                          </dd>
                        </div>
                      )}
                    </>
                  )}
                  {profile.hasAirPurifier && (
                    <div>
                      <dt className="text-xs text-[#444746]">
                        Home Air Purifier
                      </dt>
                      <dd className="mt-0.5 text-sm font-medium text-[#1F1F1F]">
                        {profile.hasAirPurifier}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>

              {/* Health Profile */}
              <section className="rounded-2xl border border-[#E3E3E3] p-4 sm:p-5">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#444746]">
                  Health Profile
                </h3>
                <div className="flex flex-wrap gap-2">
                  {profile.healthSensitivities.map((condition) => {
                    const isNone = condition === NONE_HEALTH_OPTION;
                    return (
                      <span
                        key={condition}
                        className={[
                          'inline-flex items-center rounded-full px-3 py-1 text-xs font-medium',
                          isNone
                            ? 'bg-[#F0F4F9] text-[#444746] border border-[#E3E3E3]'
                            : 'bg-[#D3E3FD] text-[#041E49]',
                        ].join(' ')}
                      >
                        {condition}
                      </span>
                    );
                  })}
                </div>
              </section>

              {/* Location Settings */}
              <section className="rounded-2xl border border-[#E3E3E3] p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
                    Location Settings
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleRefreshLocation()}
                    disabled={isRefreshingLoc}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E3E3E3] bg-white px-3 py-1 text-xs font-medium text-[#0B57D0] hover:bg-[#F0F4F9] cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isRefreshingLoc ? 'animate-spin' : ''}`}
                    />
                    {isRefreshingLoc ? 'Refreshing...' : 'Refresh location'}
                  </button>
                </div>

                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#1F1F1F]">
                      {locationMeta?.title}
                    </p>
                    {(profile.location.stationName || profile.location.city) && (
                      <p className="text-xs text-[#1F1F1F]">
                        Active station:{' '}
                        <span className="font-medium">
                          {profile.location.stationName || profile.location.city}
                        </span>
                      </p>
                    )}
                    {hasResolvedCoords && profile.location.coordinates ? (
                      <p className="text-xs text-[#444746]">
                        Coordinates:{' '}
                        <span className="font-medium text-[#1F1F1F]">
                          {profile.location.coordinates.latitude},{' '}
                          {profile.location.coordinates.longitude}
                        </span>
                      </p>
                    ) : (
                      <p className="text-xs text-[#444746]">
                        {profile.location.statusNote ||
                          'Using regional station detection.'}
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* Appearance (Light / Dark Mode) */}
              <section className="rounded-2xl border border-[#E3E3E3] p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
                      Appearance
                    </h3>
                    <p className="mt-0.5 text-xs text-[#444746]">
                      Choose Light (White) or Dark theme
                    </p>
                  </div>

                  <div
                    role="group"
                    aria-label="Theme mode"
                    className="inline-flex rounded-full border border-[#E3E3E3] bg-[#F0F4F9] p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => onChangeTheme('light')}
                      className={[
                        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                        theme === 'light'
                          ? 'bg-white text-[#0B57D0] border border-[#E3E3E3]'
                          : 'text-[#444746] hover:text-[#1F1F1F]',
                      ].join(' ')}
                    >
                      <Sun className="h-3.5 w-3.5" />
                      Light
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTheme('dark')}
                      className={[
                        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                        theme === 'dark'
                          ? 'bg-[#D3E3FD] text-[#041E49]'
                          : 'text-[#444746] hover:text-[#1F1F1F]',
                      ].join(' ')}
                    >
                      <Moon className="h-3.5 w-3.5" />
                      Dark
                    </button>
                  </div>
                </div>
              </section>

              {/* Privacy & Clear Data */}
              <div className="space-y-3 rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-4">
                <p className="flex items-start gap-2 text-xs text-[#444746]">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B57D0]" />
                  <span>
                    Your health and location preferences are stored locally in your browser and can be edited or cleared anytime.
                  </span>
                </p>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B3261E] hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear My Data / Reset Profile
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FCE8E6] bg-white p-3">
                    <span className="text-xs font-medium text-[#1F1F1F]">
                      Clear saved profile and restart onboarding?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="rounded-full px-3 py-1 text-xs font-medium text-[#444746] hover:bg-[#F0F4F9] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={onResetProfile}
                        className="rounded-full bg-[#B3261E] px-3 py-1 text-xs font-medium text-white hover:bg-[#8C1D18] cursor-pointer"
                      >
                        Confirm Reset
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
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
                        Please select whether you participate in outdoor sports or activities.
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
                          setForm((prev) => ({ ...prev, hasAirPurifier: option }))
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
                    Select at least one option (or &quot;None of the above&quot;).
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
