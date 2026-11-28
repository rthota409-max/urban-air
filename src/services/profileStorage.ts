import type {
  LocationState,
  OnboardingDraft,
  ThemeMode,
  UserProfile,
} from '../types/profile';

const PROFILE_STORAGE_KEY = 'urban_air.user_profile.v1';
const DRAFT_STORAGE_KEY = 'urban_air.onboarding_draft.v1';
const THEME_STORAGE_KEY = 'urban_air.theme.v1';

export function getStoredTheme(): ThemeMode {
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

/**
 * Repository interface for user profile persistence.
 * Designed so localStorage can be swapped for a backend/database client
 * without changing UI components.
 */
export interface ProfileRepository {
  getProfile(): UserProfile | null;
  saveProfile(profile: UserProfile): UserProfile;
  clearProfile(): void;
  getDraft(): OnboardingDraft | null;
  saveDraft(draft: OnboardingDraft): void;
  clearDraft(): void;
}

class LocalStorageProfileRepository implements ProfileRepository {
  getProfile(): UserProfile | null {
    try {
      const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  }

  saveProfile(profile: UserProfile): UserProfile {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    return profile;
  }

  clearProfile(): void {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
  }

  getDraft(): OnboardingDraft | null {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as OnboardingDraft;
    } catch {
      return null;
    }
  }

  saveDraft(draft: OnboardingDraft): void {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  }

  clearDraft(): void {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  }
}

export const profileRepository: ProfileRepository = new LocalStorageProfileRepository();

export const EMPTY_ONBOARDING_DRAFT: OnboardingDraft = {
  profession: null,
  maritalStatus: null,
  hasChildren: null,
  commuteMode: null,
  outdoorSports: null,
  hasAirPurifier: null,
  healthSensitivities: [],
  fullName: '',
  age: '',
  locationPreference: null,
};

/**
 * Requests browser geolocation with a non-blocking fallback if permission
 * is denied or unavailable.
 */
export function captureBrowserLocation(
  preference: LocationState['preference']
): Promise<LocationState> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        preference,
        status: 'unavailable',
        coordinates: null,
        statusNote: 'Geolocation is not supported by this browser.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          preference,
          status: 'granted',
          coordinates: {
            latitude: Number(position.coords.latitude.toFixed(5)),
            longitude: Number(position.coords.longitude.toFixed(5)),
            accuracy: Math.round(position.coords.accuracy),
            capturedAt: new Date().toISOString(),
          },
          statusNote: 'Location access granted.',
        });
      },
      (error) => {
        const note =
          error.code === error.PERMISSION_DENIED
            ? 'Browser location permission was denied. Using general regional advisory.'
            : 'Unable to determine exact location right now.';
        resolve({
          preference,
          status: 'denied',
          coordinates: null,
          statusNote: note,
        });
      },
      {
        enableHighAccuracy: false,
        timeout: 6000,
        maximumAge: 60000,
      }
    );
  });
}
