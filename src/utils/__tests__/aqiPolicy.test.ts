import { describe, expect, it, vi, afterEach } from 'vitest';
import type { OpenMeteoHourlyPoint } from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import { getLocalDateKey } from '../aqiAdvisory';
import {
  computeDeterministicAqiPolicy,
  getBestVentilationWindow,
} from '../aqiPolicy';

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'test-user',
    fullName: 'Aarav Mehta',
    age: 30,
    profession: 'Office / Indoor Worker',
    maritalStatus: 'Single',
    hasChildren: null,
    commuteMode: 'Bus / Metro / Train',
    outdoorSports: null,
    hasAirPurifier: 'No',
    healthSensitivities: ['None of the above'],
    location: {
      preference: 'while_using',
      status: 'granted',
      coordinates: { latitude: 12.3, longitude: 76.65, capturedAt: now },
      city: 'Mysuru',
    },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeTodayHourly(aqis: number[]): OpenMeteoHourlyPoint[] {
  const today = getLocalDateKey();
  return aqis.map((val, idx) => {
    const hour24 = idx % 24;
    const period = hour24 >= 12 ? 'PM' : 'AM';
    const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    return {
      timeIso: `${today}T${String(hour24).padStart(2, '0')}:00`,
      hourLabel: `${h12} ${period}`,
      hour24,
      usAqi: val,
      pm25: null,
      windSpeed: 10,
      uvIndex: 5,
    };
  });
}

describe('computeDeterministicAqiPolicy', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('handles unavailable AQI ("-") safely without crashing', () => {
    const policy = computeDeterministicAqiPolicy('-', 'us_epa', makeProfile());
    expect(policy.category.label).toBe('Unavailable');
    expect(policy.maskRequired).toBe(false);
    expect(policy.quickActions).toHaveLength(4);
  });

  it('never uses "No restrictions" or "Safe for all" when user has Asthma or sensitive conditions at AQI 0-50', () => {
    const asthmaProfile = makeProfile({ healthSensitivities: ['Asthma'] });
    const policy = computeDeterministicAqiPolicy(35, 'us_epa', asthmaProfile);
    expect(policy.outdoorGuidance).toBe(
      'Generally low risk — watch for symptoms'
    );
    expect(policy.precautionGuidance).toBe('Low risk — keep inhaler handy');
    expect(policy.outdoorGuidance.toLowerCase()).not.toContain(
      'completely safe'
    );
    expect(policy.precautionGuidance).not.toBe('No restrictions');

    const heartProfile = makeProfile({
      healthSensitivities: ['Heart / Cardiovascular Condition'],
    });
    const heartPolicy = computeDeterministicAqiPolicy(
      0,
      'us_epa',
      heartProfile
    );
    expect(heartPolicy.precautionGuidance).toBe(
      'Generally low risk — watch for symptoms'
    );
  });

  it('evaluates US EPA AQI boundary values (50, 100, 150, 200, 300, 500)', () => {
    const healthy = makeProfile();

    const p50 = computeDeterministicAqiPolicy(50, 'us_epa', healthy);
    expect(p50.outdoorSafe).toBe(true);
    expect(p50.maskRequired).toBe(false);
    expect(p50.ventilationRule).toBe('Keep open');

    const p100 = computeDeterministicAqiPolicy(100, 'us_epa', healthy);
    expect(p100.outdoorSafe).toBe(true);
    expect(p100.maskRequired).toBe(false);

    const p150 = computeDeterministicAqiPolicy(150, 'us_epa', healthy);
    expect(p150.maskRequired).toBe(false);
    expect(p150.maskGuidance).toBe('Optional on commutes');

    const sensitive150 = computeDeterministicAqiPolicy(
      150,
      'us_epa',
      makeProfile({ healthSensitivities: ['COPD / Chronic Bronchitis'] })
    );
    expect(sensitive150.outdoorSafe).toBe(false);

    const p200 = computeDeterministicAqiPolicy(200, 'us_epa', healthy);
    expect(p200.outdoorSafe).toBe(false);
    expect(p200.maskRequired).toBe(true);
    expect(p200.maskGuidance).toBe('N95 / KN95 outdoors');

    const p300 = computeDeterministicAqiPolicy(300, 'us_epa', healthy);
    expect(p300.outdoorSafe).toBe(false);
    expect(p300.maskRequired).toBe(true);
    expect(p300.outdoorGuidance).toBe('Stay indoors');

    const p500 = computeDeterministicAqiPolicy(500, 'us_epa', healthy);
    expect(p500.category.label).toBe('Hazardous');
    expect(p500.ventilationRule).toBe('Keep sealed');
  });

  it('distinguishes India NAQI bands from US EPA bands', () => {
    const healthy = makeProfile();

    // 180 is Unhealthy under US EPA, but Moderate (101-200) under India NAQI
    const us180 = computeDeterministicAqiPolicy(180, 'us_epa', healthy);
    const in180 = computeDeterministicAqiPolicy(180, 'india_naqi', healthy);
    expect(us180.maskRequired).toBe(true);
    expect(in180.maskRequired).toBe(false);
    expect(in180.category.label).toBe('Moderate');

    // 250 is Very Unhealthy under US EPA (Stay indoors), Poor (201-300) under India NAQI
    const us250 = computeDeterministicAqiPolicy(250, 'us_epa', healthy);
    const in250 = computeDeterministicAqiPolicy(250, 'india_naqi', healthy);
    expect(us250.outdoorGuidance).toBe('Stay indoors');
    expect(in250.outdoorGuidance).toBe('Limit exercise');
    expect(in250.category.label).toBe('Poor');
  });

  it('syncs air purifier override into ventilation rules', () => {
    const withPurifier = makeProfile({ hasAirPurifier: 'Yes' });
    const withoutPurifier = makeProfile({ hasAirPurifier: 'No' });

    expect(
      computeDeterministicAqiPolicy(180, 'us_epa', withPurifier).ventilationRule
    ).toBe('Keep closed + purify');
    expect(
      computeDeterministicAqiPolicy(180, 'us_epa', withoutPurifier)
        .ventilationRule
    ).toBe('Keep closed');

    expect(
      computeDeterministicAqiPolicy(320, 'us_epa', withPurifier).ventilationRule
    ).toBe('Keep sealed + purify');
    expect(
      computeDeterministicAqiPolicy(320, 'us_epa', withoutPurifier)
        .ventilationRule
    ).toBe('Keep sealed');
  });

  it('detects pregnancy as high-risk for inhaler/meds precaution label', () => {
    const pregnant = makeProfile({ healthSensitivities: ['Pregnancy'] });
    const policy = computeDeterministicAqiPolicy(160, 'us_epa', pregnant);
    expect(policy.hasHighRisk).toBe(true);
    expect(policy.quickActions.find((q) => q.id === 'precaution')?.label).toBe(
      'Inhaler / Meds'
    );
  });
});

describe('getBestVentilationWindow', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns "Best air right now" when current AQI is cleaner than upcoming daytime hours', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${getLocalDateKey()}T09:00:00`));

    const hourly = makeTodayHourly(
      Array.from({ length: 24 }, (_, h) => (h >= 12 && h <= 15 ? 80 : 95))
    );

    const win = getBestVentilationWindow(hourly, 40, 'us_epa');
    expect(win).not.toBeNull();
    expect(win?.summaryText).toContain('Best air right now');
    expect(win?.isHighPollution).toBe(false);
  });

  it('flags high pollution windows when even the cleanest window exceeds threshold', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${getLocalDateKey()}T08:00:00`));

    const hourly = makeTodayHourly(Array.from({ length: 24 }, () => 220));
    const win = getBestVentilationWindow(hourly, 240, 'us_epa');
    expect(win?.isHighPollution).toBe(true);
    expect(win?.summaryText).toContain(
      'Keep windows closed & wear N95 outdoors'
    );
  });
});
