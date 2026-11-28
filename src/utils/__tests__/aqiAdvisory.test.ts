import { describe, expect, it } from 'vitest';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import type { UserProfile } from '../../types/profile';
import {
  convertUsAqiToIndiaNaqi,
  formatPollutantName,
  getAqiCategory,
  getDeterministicQuickActions,
  getDisplayAqi,
  hasHighRiskCondition,
  pm25UgToIndiaNaqi,
  pm25UgToUsAqi,
} from '../aqiAdvisory';

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'test-user',
    fullName: 'Aarav Mehta',
    age: 34,
    profession: 'Office / Indoor Worker',
    maritalStatus: 'Single',
    hasChildren: 'No',
    commuteMode: 'Car / Cab',
    outdoorSports: 'No',
    hasAirPurifier: 'No',
    healthSensitivities: [NONE_HEALTH_OPTION],
    location: {
      preference: 'while_using',
      status: 'granted',
      coordinates: { latitude: 12.97, longitude: 77.59, capturedAt: now },
      city: 'Bengaluru',
    },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('aqiAdvisory & aqiScales', () => {
  it('categorizes US EPA and India NAQI bands accurately including unavailable "-"', () => {
    expect(getAqiCategory('-', 'us_epa').label).toBe('Unavailable');
    expect(getAqiCategory(30, 'us_epa').label).toBe('Good');
    expect(getAqiCategory(130, 'us_epa').label).toBe('Sensitive Groups');
    expect(getAqiCategory(85, 'india_naqi').label).toBe('Satisfactory');
    expect(getAqiCategory(350, 'india_naqi').label).toBe('Very Poor');
  });

  it('detects high-risk profiles from respiratory conditions', () => {
    expect(hasHighRiskCondition(makeProfile())).toBe(false);
    expect(
      hasHighRiskCondition(makeProfile({ healthSensitivities: ['Asthma'] }))
    ).toBe(true);
  });

  it('tailors deterministic quick action chips for high AQI and sensitive groups', () => {
    const chipsLow = getDeterministicQuickActions(35, makeProfile());
    expect(chipsLow[0].value).toContain('Safe');
    expect(chipsLow[1].value).toContain('Not needed');

    const chipsHigh = getDeterministicQuickActions(
      240,
      makeProfile({ healthSensitivities: ['Asthma'], hasAirPurifier: 'Yes' })
    );
    expect(chipsHigh[0].value).toContain('Stay indoors');
    expect(chipsHigh[1].value).toContain('N95');
    expect(chipsHigh[2].value).toContain('purify');
  });

  it('converts between US EPA AQI, India NAQI, and PM2.5 µg/m³', () => {
    expect(convertUsAqiToIndiaNaqi(0)).toBe(0);
    expect(convertUsAqiToIndiaNaqi(150)).toBeGreaterThan(80);
    expect(getDisplayAqi('-', 'india_naqi')).toBe('-');
    expect(getDisplayAqi(100, 'us_epa')).toBe(100);
    expect(pm25UgToIndiaNaqi(30)).toBe(50);
    expect(pm25UgToUsAqi(12)).toBe(50);
    expect(formatPollutantName('pm25')).toBe('PM2.5');
    expect(formatPollutantName('o3')).toBe('O₃');
  });
});
