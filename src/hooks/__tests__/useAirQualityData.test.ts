import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import type { AqiFetchResult, OpenMeteoData } from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import { useAirQualityData } from '../useAirQualityData';

const fetchCurrentAqiMock = vi.fn();
const fetchOpenMeteoMock = vi.fn();

vi.mock('../../services/waqiService', () => ({
  fetchCurrentAqi: (...args: unknown[]) => fetchCurrentAqiMock(...args),
}));

vi.mock('../../services/openMeteoService', () => ({
  fetchOpenMeteoHourly: (...args: unknown[]) => fetchOpenMeteoMock(...args),
}));

vi.mock('../../services/geminiAdvisoryService', async () => {
  const actual = await vi.importActual<
    typeof import('../../services/geminiAdvisoryService')
  >('../../services/geminiAdvisoryService');
  return {
    ...actual,
    generateAiAdvisory: vi.fn(async (data, profile, standard, bestWindow) =>
      actual.buildDeterministicFallbackAdvisory(
        data,
        profile,
        standard,
        bestWindow
      )
    ),
  };
});

function makeProfile(): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'hook-user',
    fullName: 'Riya Sharma',
    age: 29,
    profession: 'Office / Indoor Worker',
    maritalStatus: 'Single',
    hasChildren: 'No',
    commuteMode: 'Car / Cab',
    outdoorSports: null,
    hasAirPurifier: 'No',
    healthSensitivities: [NONE_HEALTH_OPTION],
    location: {
      preference: 'while_using',
      status: 'granted',
      coordinates: { latitude: 12.305, longitude: 76.655, capturedAt: now },
      city: 'Mysuru',
    },
    createdAt: now,
    updatedAt: now,
  };
}

function makeAqiResult(aqi = 48): AqiFetchResult {
  return {
    sourceMode: 'coordinates',
    data: {
      aqi,
      idx: 12439,
      attributions: [],
      dominentpol: 'pm25',
      city: {
        geo: [12.305, 76.655],
        name: 'Hebbal 1st Stage, Mysuru',
        url: 'https://aqicn.org',
      },
      time: {
        s: '2026-11-28 12:00:00',
        tz: '+05:30',
        v: aqi,
        iso: new Date().toISOString(),
      },
      iaqi: { pm25: { v: aqi }, t: { v: 25 }, h: { v: 65 }, w: { v: 3.4 } },
    },
  };
}

function makeOpenMeteo(): OpenMeteoData {
  return {
    hourly: [
      {
        timeIso: '2026-11-28T08:00',
        hourLabel: '8 AM',
        hour24: 8,
        usAqi: 40,
        pm25: 12,
        windSpeed: 10,
        uvIndex: 2,
      },
      {
        timeIso: '2026-11-28T09:00',
        hourLabel: '9 AM',
        hour24: 9,
        usAqi: 38,
        pm25: 11,
        windSpeed: 11,
        uvIndex: 3,
      },
    ],
    bestWindow: {
      startLabel: '8 AM',
      endLabel: '10 AM',
      avgAqi: 39,
      isHighPollution: false,
      summaryText: '8 AM – 10 AM (avg ~39 AQI)',
    },
    currentWindSpeed: 10,
    currentUvIndex: 2,
  };
}

describe('useAirQualityData', () => {
  beforeEach(() => {
    window.localStorage.clear();
    fetchCurrentAqiMock.mockReset();
    fetchOpenMeteoMock.mockReset();
  });

  it('loads WAQI & Open-Meteo data and updates header summary + AI advisory', async () => {
    fetchCurrentAqiMock.mockResolvedValue(makeAqiResult(48));
    fetchOpenMeteoMock.mockResolvedValue(makeOpenMeteo());
    const profile = makeProfile();
    const onResolvedLocationMeta = vi.fn();
    const onHeaderSummaryChange = vi.fn();

    const { result } = renderHook(() =>
      useAirQualityData({
        profile,
        onResolvedLocationMeta,
        onHeaderSummaryChange,
      })
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.displayAqi).toBe(48);
    expect(result.current.error).toBeNull();
    expect(onResolvedLocationMeta).toHaveBeenCalledWith(
      expect.objectContaining({
        city: 'Mysuru',
        stationName: 'Hebbal 1st Stage, Mysuru',
      })
    );
    expect(onHeaderSummaryChange).toHaveBeenCalledWith({
      city: 'Hebbal 1st Stage',
      aqi: 48,
    });

    await act(async () => {
      await result.current.loadAqi(true);
    });
    expect(fetchCurrentAqiMock).toHaveBeenCalledTimes(2);
  });

  it('captures error state cleanly when WAQI fetch fails', async () => {
    fetchCurrentAqiMock.mockRejectedValue(new Error('Network offline'));
    const profile = makeProfile();

    const { result } = renderHook(() => useAirQualityData({ profile }));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBe('Network offline');
    expect(result.current.displayAqi).toBe('-');
  });
});
