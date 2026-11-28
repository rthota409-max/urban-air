import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WaqiData } from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import { AiChatCard } from '../aqi/AiChatCard';
import { AqiHeroCard } from '../aqi/AqiHeroCard';
import { ForecastSection } from '../aqi/ForecastSection';
import { PollutantBreakdown } from '../aqi/PollutantBreakdown';
import { NearbyHospitalsSection } from '../hospitals/NearbyHospitalsSection';
import { Header } from '../layout/Header';
import { OnboardingFlow } from '../onboarding/OnboardingFlow';
import { ProfileModal } from '../profile/ProfileModal';
import { RoutineImpactView } from '../routine/RoutineImpactView';
import { Snackbar } from '../ui/Snackbar';

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'user-a11y',
    fullName: 'Riya Sharma',
    age: 29,
    profession: 'Office / Indoor Worker',
    maritalStatus: 'Married',
    hasChildren: 'Yes',
    commuteMode: 'Car / Cab',
    outdoorSports: null,
    hasAirPurifier: 'No',
    healthSensitivities: ['Asthma'],
    location: {
      preference: 'while_using',
      status: 'granted',
      coordinates: { latitude: 12.305, longitude: 76.655, capturedAt: now },
      city: 'Mysuru',
      stationName: 'Hebbal 1st Stage, Mysuru, India',
    },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeWaqiData(aqi = 76): WaqiData {
  return {
    aqi,
    idx: 12439,
    attributions: [],
    dominentpol: 'pm25',
    city: {
      geo: [12.21041, 76.37376],
      name: 'Hebbal 1st Stage, Mysuru, India',
      url: 'https://aqicn.org/city/india/mysuru/hebbal-1st-stage',
    },
    time: {
      s: '2026-11-28 12:00:00',
      tz: '+05:30',
      v: aqi,
      iso: new Date().toISOString(),
    },
    iaqi: {
      pm25: { v: aqi },
      t: { v: 25.2 },
      h: { v: 70 },
      w: { v: 3.5 },
    },
  };
}

describe('Accessibility (vitest-axe & keyboard)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('OnboardingFlow has zero axe accessibility violations', async () => {
    const { container } = render(<OnboardingFlow onComplete={vi.fn()} />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('AqiHeroCard has zero axe accessibility violations', async () => {
    const { container } = render(
      <AqiHeroCard
        data={makeWaqiData(76)}
        sourceMode="coordinates"
        profile={makeProfile()}
        aqiStandard="us_epa"
        onChangeAqiStandard={vi.fn()}
        isRefreshing={false}
        onRefresh={vi.fn()}
      />
    );
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('RoutineImpactView has zero axe accessibility violations', async () => {
    const { container } = render(
      <RoutineImpactView
        profile={makeProfile()}
        aqiData={makeWaqiData(150)}
        aqiStandard="us_epa"
        bestWindow={null}
        currentOpenMeteoPm25={55}
        onTogglePurifier={vi.fn()}
      />
    );
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('Header location switcher modal closes on Escape key', async () => {
    const user = userEvent.setup();
    render(
      <Header
        fullName="Riya Sharma"
        onOpenProfile={vi.fn()}
        activeTab="overview"
        onSelectTab={vi.fn()}
        theme="light"
        onToggleTheme={vi.fn()}
        activeCityLabel="Mysuru"
        onSelectCityLocation={vi.fn()}
      />
    );

    const locationBtn = screen.getByRole('button', {
      name: /Change location/i,
    });
    await user.click(locationBtn);
    expect(
      screen.getByRole('dialog', { name: /Switch city/i })
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: /Switch city/i })
    ).not.toBeInTheDocument();
  });

  it('Header has zero axe accessibility violations', async () => {
    const { container } = render(
      <Header
        fullName="Riya Sharma"
        onOpenProfile={vi.fn()}
        activeTab="overview"
        onSelectTab={vi.fn()}
        theme="light"
        onToggleTheme={vi.fn()}
        activeCityLabel="Mysuru"
        onSelectCityLocation={vi.fn()}
      />
    );
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('ForecastSection has zero axe accessibility violations', async () => {
    const { container } = render(
      <ForecastSection
        pm25Forecast={[
          { day: '2026-11-28', min: 25, avg: 45, max: 70 },
          { day: '2026-11-29', min: 30, avg: 55, max: 85 },
        ]}
        openMeteo={null}
        aqiStandard="us_epa"
      />
    );
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('ProfileModal, PollutantBreakdown, Snackbar, AiChatCard, and NearbyHospitalsSection have zero axe violations', async () => {
    const profile = makeProfile();
    const waqi = makeWaqiData(76);

    const { container: modalEl } = render(
      <ProfileModal
        profile={profile}
        isOpen={true}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onResetProfile={vi.fn()}
      />
    );
    expect((await axe(modalEl)).violations).toEqual([]);

    const { container: pollEl } = render(
      <PollutantBreakdown iaqi={waqi.iaqi} dominantPollutant="pm25" />
    );
    expect((await axe(pollEl)).violations).toEqual([]);

    const { container: snackEl } = render(
      <Snackbar message="Profile saved" onDismiss={vi.fn()} />
    );
    expect((await axe(snackEl)).violations).toEqual([]);

    const { container: chatEl } = render(
      <AiChatCard
        aqiData={waqi}
        profile={profile}
        aqiStandard="us_epa"
        bestWindow={null}
        nearestHospital={null}
      />
    );
    expect((await axe(chatEl)).violations).toEqual([]);

    const { container: hospEl } = render(
      <NearbyHospitalsSection
        userLat={12.305}
        userLng={76.655}
        activeCityName="Mysuru"
      />
    );
    expect((await axe(hospEl)).violations).toEqual([]);
  });
});
