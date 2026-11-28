import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserProfile } from '../../types/profile';
import {
  applyTheme,
  captureBrowserLocation,
  EMPTY_ONBOARDING_DRAFT,
  getStoredTheme,
  profileRepository,
} from '../profileStorage';

function makeProfile(): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'p1',
    fullName: 'Riya Sharma',
    age: 28,
    profession: 'Office / Indoor Worker',
    maritalStatus: 'Single',
    hasChildren: 'No',
    commuteMode: 'Car / Cab',
    outdoorSports: null,
    hasAirPurifier: 'No',
    healthSensitivities: ['Asthma'],
    location: {
      preference: 'while_using',
      status: 'granted',
      coordinates: { latitude: 12.3, longitude: 76.65, capturedAt: now },
    },
    createdAt: now,
    updatedAt: now,
  };
}

describe('profileStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('persists and applies light/dark theme', () => {
    expect(getStoredTheme()).toBe('light');
    applyTheme('dark');
    expect(getStoredTheme()).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('saves, loads, and clears profile and onboarding draft', () => {
    const profile = makeProfile();
    profileRepository.saveProfile(profile);
    expect(profileRepository.getProfile()?.fullName).toBe('Riya Sharma');
    profileRepository.clearProfile();
    expect(profileRepository.getProfile()).toBeNull();

    const draft = { ...EMPTY_ONBOARDING_DRAFT, fullName: 'Riya' };
    profileRepository.saveDraft(draft);
    expect(profileRepository.getDraft()?.fullName).toBe('Riya');
    profileRepository.clearDraft();
    expect(profileRepository.getDraft()).toBeNull();
  });

  it('captures browser geolocation when granted and handles denial', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((success) =>
          success({
            coords: {
              latitude: 12.305123,
              longitude: 76.655987,
              accuracy: 25.4,
            },
          })
        ),
      },
    });

    const granted = await captureBrowserLocation('while_using');
    expect(granted.status).toBe('granted');
    expect(granted.coordinates?.latitude).toBe(12.30512);
    expect(granted.coordinates?.accuracy).toBe(25);

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((_s, error) =>
          error({ code: 1, PERMISSION_DENIED: 1 })
        ),
      },
    });

    const denied = await captureBrowserLocation('while_using');
    expect(denied.status).toBe('denied');
    expect(denied.coordinates).toBeNull();
  });
});
