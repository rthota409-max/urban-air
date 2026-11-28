import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WaqiData } from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import { AqiHeroCard } from '../aqi/AqiHeroCard';
import { OnboardingFlow } from '../onboarding/OnboardingFlow';
import { RoutineImpactView } from '../routine/RoutineImpactView';

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'user-1',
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

describe('AppFlows component integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('completes 1-click Delhi Winter Smog preview from OnboardingFlow', async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();

    render(<OnboardingFlow onComplete={onComplete} />);

    const skipBtn = screen.getByRole('button', {
      name: /Skip setup & preview Delhi Winter Smog/i,
    });
    await user.click(skipBtn);

    expect(onComplete).toHaveBeenCalledTimes(1);
    const created = onComplete.mock.calls[0][0] as UserProfile;
    expect(created.location.city).toBe('Delhi-NCR');
    expect(created.location.sourceMode).toBe('preset');
  });

  it('validates missing/invalid age in OnboardingFlow and completes with mocked GPS', async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((success: PositionCallback) =>
          success({
            coords: {
              latitude: 12.30518,
              longitude: 76.65536,
              accuracy: 25,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          } as GeolocationPosition)
        ),
      },
    });

    render(<OnboardingFlow onComplete={onComplete} />);

    // Step 1: Profession
    await user.click(
      screen.getByRole('radio', { name: /Office \/ Indoor Worker/i })
    );
    await user.click(screen.getByRole('button', { name: 'Next' }));

    // Step 2: Household (marital status + commute mode + home air purifier)
    await user.click(screen.getByRole('radio', { name: 'Single' }));
    await user.click(screen.getByRole('radio', { name: 'Car / Cab' }));
    await user.click(screen.getByRole('radio', { name: 'No' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    // Step 3: Health
    await user.click(
      screen.getByRole('checkbox', { name: /None of the above/i })
    );
    await user.click(screen.getByRole('button', { name: 'Next' }));

    // Step 4: Personal Details — missing age keeps Finish Setup disabled
    await user.type(screen.getByLabelText(/Full name/i), 'Riya Sharma');
    const finishBtn = screen.getByRole('button', { name: /Finish Setup/i });
    expect(finishBtn).toBeDisabled();

    await user.type(screen.getByLabelText(/Age/i), '28');
    expect(finishBtn).toBeEnabled();
    await user.click(finishBtn);

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    const profile = onComplete.mock.calls[0][0] as UserProfile;
    expect(profile.fullName).toBe('Riya Sharma');
    expect(profile.age).toBe(28);
    expect(profile.location.sourceMode).toBe('gps');
  });

  it('toggles between US EPA AQI and India NAQI on AqiHeroCard', async () => {
    const user = userEvent.setup();
    const onChangeStandard = vi.fn();

    const { rerender } = render(
      <AqiHeroCard
        data={makeWaqiData(120)}
        sourceMode="coordinates"
        profile={makeProfile()}
        aqiStandard="us_epa"
        onChangeAqiStandard={onChangeStandard}
        isRefreshing={false}
        onRefresh={vi.fn()}
      />
    );

    expect(screen.getByText('120')).toBeInTheDocument();
    expect(screen.getByText('Sensitive Groups')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'India NAQI' }));
    expect(onChangeStandard).toHaveBeenCalledWith('india_naqi');

    rerender(
      <AqiHeroCard
        data={makeWaqiData(120)}
        sourceMode="coordinates"
        profile={makeProfile()}
        aqiStandard="india_naqi"
        onChangeAqiStandard={onChangeStandard}
        isRefreshing={false}
        onRefresh={vi.fn()}
      />
    );

    // 120 US EPA converts to Satisfactory under India NAQI
    expect(screen.getByText('Satisfactory')).toBeInTheDocument();
  });

  it('updates Personal Protection & Community Impact live when toggling swaps in RoutineImpactView', async () => {
    const user = userEvent.setup();
    const onTogglePurifier = vi.fn();

    render(
      <RoutineImpactView
        profile={makeProfile()}
        aqiData={makeWaqiData(150)}
        aqiStandard="us_epa"
        bestWindow={null}
        currentOpenMeteoPm25={55}
        onTogglePurifier={onTogglePurifier}
      />
    );

    // Floor Cleaning starts ON by default; turning it OFF shows the 0-emission-swaps hint
    const cleaningSwitch = screen.getByRole('switch', {
      name: /Floor Cleaning/i,
    });
    await user.click(cleaningSwitch);
    expect(
      screen.getByText(/Enable Commute, Cooking, or Floor Cleaning/i)
    ).toBeInTheDocument();

    const commuteSwitch = screen.getByRole('switch', { name: /Commute/i });
    await user.click(commuteSwitch);
    expect(commuteSwitch).toHaveAttribute('aria-checked', 'true');
    // 120 families * 125 kg CO2 = 15,000
    expect(screen.getByText('15,000')).toBeInTheDocument();

    const purifierSwitch = screen.getByRole('switch', {
      name: /I have an air purifier/i,
    });
    await user.click(purifierSwitch);
    expect(onTogglePurifier).toHaveBeenCalledWith(true);
  });
});
