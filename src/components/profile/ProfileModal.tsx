import { useEffect, useRef, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import { LOCATION_PREFERENCE_OPTIONS } from '../../constants/onboardingOptions';
import { captureBrowserLocation } from '../../services/profileStorage';
import type { UserProfile } from '../../types/profile';
import { validateAge, validateFullName } from '../../utils/validation';
import { Button } from '../ui/Button';
import { ProfileEditForm, type EditFormState } from './ProfileEditForm';
import { ProfileSummaryView } from './ProfileSummaryView';

interface ProfileModalProps {
  profile: UserProfile;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updated: UserProfile) => void;
  onResetProfile: () => void;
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
            <ProfileEditForm
              form={form}
              setForm={setForm}
              nameError={nameError}
              ageError={ageError}
              isFormStudent={isFormStudent}
              householdValid={householdValid}
              healthValid={healthValid}
            />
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
