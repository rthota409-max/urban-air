import { Lock, MapPin, RefreshCw, Trash2 } from 'lucide-react';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import type { UserProfile } from '../../types/profile';

interface ProfileSummaryViewProps {
  profile: UserProfile;
  locationMeta: { title: string } | null;
  hasResolvedCoords: boolean;
  isRefreshingLoc: boolean;
  onRefreshLocation: () => void;
  confirmReset: boolean;
  onSetConfirmReset: (val: boolean) => void;
  onResetProfile: () => void;
}

/** Read-only summary view inside ProfileModal showing personal, health, and location info. */
export function ProfileSummaryView({
  profile,
  locationMeta,
  hasResolvedCoords,
  isRefreshingLoc,
  onRefreshLocation,
  confirmReset,
  onSetConfirmReset,
  onResetProfile,
}: ProfileSummaryViewProps) {
  return (
    <div className="space-y-5">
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
                  <dt className="text-xs text-[#444746]">Marital Status</dt>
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
              <dt className="text-xs text-[#444746]">Home Air Purifier</dt>
              <dd className="mt-0.5 text-sm font-medium text-[#1F1F1F]">
                {profile.hasAirPurifier}
              </dd>
            </div>
          )}
        </dl>
      </section>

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

      <section className="rounded-2xl border border-[#E3E3E3] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
            Location Settings
          </h3>
          <button
            type="button"
            onClick={onRefreshLocation}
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

      <div className="space-y-3 rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-4">
        <p className="flex items-start gap-2 text-xs text-[#444746]">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B57D0]" />
          <span>
            Your health and location preferences are stored locally in your
            browser and can be edited or cleared anytime.
          </span>
        </p>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => onSetConfirmReset(true)}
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
                onClick={() => onSetConfirmReset(false)}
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
  );
}
