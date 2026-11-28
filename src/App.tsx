import { useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { HomeView } from './components/home/HomeView';
import { Header, type AppSectionTab } from './components/layout/Header';
import { OnboardingFlow } from './components/onboarding/OnboardingFlow';
import { ProfileModal } from './components/profile/ProfileModal';
import { Snackbar } from './components/ui/Snackbar';
import type { PresetCityOption } from './constants/onboardingOptions';
import {
  reverseGeocodeCity,
  type AutocompleteLocation,
} from './services/geoapifyService';
import {
  applyTheme,
  captureBrowserLocation,
  getStoredTheme,
  profileRepository,
} from './services/profileStorage';
import type { ThemeMode, UserProfile } from './types/profile';

const TAB_ORDER: Record<AppSectionTab, number> = {
  overview: 0,
  assistant: 1,
  forecast: 2,
  routine: 3,
  hospitals: 4,
};

export function App() {
  const [profile, setProfile] = useState<UserProfile | null>(() =>
    profileRepository.getProfile()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = profileRepository.getProfile()?.theme ?? getStoredTheme();
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleChangeTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    applyTheme(nextTheme);
    if (profile) {
      const updated: UserProfile = {
        ...profile,
        theme: nextTheme,
      };
      profileRepository.saveProfile(updated);
      setProfile(updated);
    }
  };
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [locationPromptRequest, setLocationPromptRequest] = useState<{
    id: number;
    message: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<AppSectionTab>('overview');
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>(
    'right'
  );
  const [headerSummary, setHeaderSummary] = useState<{
    city: string;
    aqi: number | '-';
  }>({ city: '', aqi: '-' });

  const handleSelectTab = useCallback(
    (nextTab: AppSectionTab) => {
      if (nextTab === activeTab) return;
      setSlideDirection(
        TAB_ORDER[nextTab] >= TAB_ORDER[activeTab] ? 'right' : 'left'
      );
      setActiveTab(nextTab);
    },
    [activeTab]
  );

  const handleOnboardingComplete = (savedProfile: UserProfile) => {
    setProfile(savedProfile);
    setActiveTab('overview');
  };

  const handleProfileSave = (updatedProfile: UserProfile) => {
    profileRepository.saveProfile(updatedProfile);
    setProfile(updatedProfile);
    setIsProfileOpen(false);
    setActiveTab('overview');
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

  const handleSelectPresetCity = (preset: PresetCityOption) => {
    if (!profile) return;
    const now = new Date().toISOString();
    const updated: UserProfile = {
      ...profile,
      location: {
        ...profile.location,
        status: 'granted',
        coordinates: {
          latitude: preset.lat,
          longitude: preset.lng,
          capturedAt: now,
        },
        city: preset.city,
        stationName: preset.label,
        sourceMode: 'preset',
        updatedAt: now,
        statusNote: `Preset city: ${preset.label}`,
      },
      updatedAt: now,
    };
    profileRepository.saveProfile(updated);
    setProfile(updated);
    setToastMessage(`Switched to ${preset.label}`);
  };

  const handleUseGpsLocation = async () => {
    if (!profile) return;
    const now = new Date().toISOString();
    const captured = await captureBrowserLocation(profile.location.preference);
    if (captured.status === 'granted' && captured.coordinates) {
      const { latitude, longitude, accuracy } = captured.coordinates;
      const detectedCity = await reverseGeocodeCity(latitude, longitude);
      const updated: UserProfile = {
        ...profile,
        location: {
          ...captured,
          city: detectedCity ?? '',
          stationName: '',
          sourceMode: 'gps',
          updatedAt: now,
        },
        updatedAt: now,
      };
      profileRepository.saveProfile(updated);
      setProfile(updated);

      if (typeof accuracy === 'number' && accuracy > 1000) {
        const km = Math.max(1, Math.round(accuracy / 1000));
        setLocationPromptRequest({
          id: Date.now(),
          message: `Browser Wi-Fi/IP estimated ${detectedCity || 'this area'} (±${km} km). Type your city if you're elsewhere:`,
        });
      } else {
        setToastMessage(
          detectedCity
            ? `Switched to live GPS (${detectedCity})`
            : 'Switched to live GPS location'
        );
      }
    } else {
      setLocationPromptRequest({
        id: Date.now(),
        message: 'Live GPS unavailable — type your city name below.',
      });
    }
  };

  const handleTogglePurifier = (hasPurifier: boolean) => {
    if (!profile) return;
    const now = new Date().toISOString();
    const updated: UserProfile = {
      ...profile,
      hasAirPurifier: hasPurifier ? 'Yes' : 'No',
      updatedAt: now,
    };
    profileRepository.saveProfile(updated);
    setProfile(updated);
  };

  const dismissToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  if (!profile) {
    return (
      <ErrorBoundary fallbackTitle="Onboarding encountered an issue">
        <OnboardingFlow onComplete={handleOnboardingComplete} />
      </ErrorBoundary>
    );
  }

  return (
    <div className="ua-page-blue-bg min-h-screen overflow-x-clip text-[#1F1F1F]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#0B57D0] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-white focus:shadow-md"
      >
        Skip to main content
      </a>
      <div aria-hidden="true" className="ua-viewport-edge-glow" />
      <Header
        fullName={profile.fullName}
        onOpenProfile={() => setIsProfileOpen(true)}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        theme={theme}
        onToggleTheme={() =>
          handleChangeTheme(theme === 'dark' ? 'light' : 'dark')
        }
        activeCityLabel={profile.location.city || headerSummary.city}
        activeAqi={headerSummary.aqi}
        onSelectCityLocation={handleSelectCityLocation}
        onSelectPresetCity={handleSelectPresetCity}
        onUseGpsLocation={() => void handleUseGpsLocation()}
        locationPromptRequest={locationPromptRequest}
      />

      <ErrorBoundary fallbackTitle="Unable to render Urban Air view">
        <HomeView
          profile={profile}
          activeTab={activeTab}
          slideDirection={slideDirection}
          onSelectTab={handleSelectTab}
          onTogglePurifier={handleTogglePurifier}
          onResolvedLocationMeta={handleResolvedLocationMeta}
          onHeaderSummaryChange={setHeaderSummary}
        />
      </ErrorBoundary>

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
