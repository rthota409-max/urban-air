import { useCallback, useState } from 'react';
import { HomeView } from './components/home/HomeView';
import { Header } from './components/layout/Header';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import { ProfileModal } from './components/profile/ProfileModal';
import { Snackbar } from './components/ui/Snackbar';
import type { AutocompleteLocation } from './services/geoapifyService';
import {
  captureBrowserLocation,
  profileRepository,
} from './services/profileStorage';
import type { UserProfile } from './types/profile';

export function App() {
  const [profile, setProfile] = useState<UserProfile | null>(() =>
    profileRepository.getProfile()
  );
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [stickySummary, setStickySummary] = useState<{
    city: string;
    aqi: number | '-';
    visible: boolean;
  }>({ city: '', aqi: '-', visible: false });

  const handleOnboardingComplete = (savedProfile: UserProfile) => {
    setProfile(savedProfile);
  };

  const handleProfileSave = (updatedProfile: UserProfile) => {
    profileRepository.saveProfile(updatedProfile);
    setProfile(updatedProfile);
    setIsProfileOpen(false);
    setToastMessage('Profile updated');
  };

  const handleResetOnboarding = () => {
    profileRepository.clearProfile();
    profileRepository.clearDraft();
    setIsProfileOpen(false);
    setProfile(null);
  };

  const handleResolvedLocationMeta = useCallback(
    (meta: { city: string; stationName: string; lat: number; lng: number }) => {
      setProfile((prev) => {
        if (!prev) return prev;
        if (
          prev.location.stationName === meta.stationName &&
          prev.location.city === meta.city &&
          prev.location.coordinates !== null
        ) {
          return prev;
        }
        const now = new Date().toISOString();
        const next: UserProfile = {
          ...prev,
          location: {
            ...prev.location,
            city: prev.location.city || meta.city,
            stationName: meta.stationName,
            coordinates: prev.location.coordinates ?? {
              latitude: Number(meta.lat.toFixed(5)),
              longitude: Number(meta.lng.toFixed(5)),
              capturedAt: now,
            },
            updatedAt: now,
          },
        };
        profileRepository.saveProfile(next);
        return next;
      });
    },
    []
  );

  const handleSelectCityLocation = (loc: AutocompleteLocation) => {
    if (!profile) return;
    const now = new Date().toISOString();
    const updated: UserProfile = {
      ...profile,
      location: {
        ...profile.location,
        status: 'granted',
        coordinates: {
          latitude: Number(loc.lat.toFixed(5)),
          longitude: Number(loc.lng.toFixed(5)),
          capturedAt: now,
        },
        city: loc.city,
        stationName: loc.label,
        sourceMode: 'manual',
        updatedAt: now,
        statusNote: `Selected city: ${loc.city}`,
      },
      updatedAt: now,
    };
    profileRepository.saveProfile(updated);
    setProfile(updated);
    setToastMessage(`Location switched to ${loc.city}`);
  };

  const handleUseGpsLocation = async () => {
    if (!profile) return;
    const now = new Date().toISOString();
    const captured = await captureBrowserLocation(profile.location.preference);
    const updated: UserProfile = {
      ...profile,
      location: {
        ...captured,
        sourceMode: captured.status === 'granted' ? 'gps' : 'ip',
        updatedAt: now,
      },
      updatedAt: now,
    };
    profileRepository.saveProfile(updated);
    setProfile(updated);
    setToastMessage(
      captured.status === 'granted'
        ? 'Switched to current GPS location'
        : 'Using nearest IP-detected station'
    );
  };

  const dismissToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  if (!profile) {
    return <OnboardingFlow onComplete={handleOnboardingComplete} />;
  }

  return (
    <div className="min-h-screen bg-[#F0F4F9] text-[#1F1F1F]">
      <Header
        fullName={profile.fullName}
        onOpenProfile={() => setIsProfileOpen(true)}
        stickyCity={stickySummary.city}
        stickyAqi={stickySummary.aqi}
        showStickyPill={stickySummary.visible}
        activeCityLabel={profile.location.city || stickySummary.city}
        onSelectCityLocation={handleSelectCityLocation}
        onUseGpsLocation={() => void handleUseGpsLocation()}
      />

      <HomeView
        profile={profile}
        onResolvedLocationMeta={handleResolvedLocationMeta}
        onStickySummaryChange={setStickySummary}
      />

      <ProfileModal
        profile={profile}
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        onSave={handleProfileSave}
        onResetProfile={handleResetOnboarding}
      />

      <Snackbar message={toastMessage} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
