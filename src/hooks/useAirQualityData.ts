import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDeterministicFallbackAdvisory,
  computeProfileHash,
  generateAiAdvisory,
  getCachedAiAdvisory,
  type CachedAiAdvisory,
} from '../services/geminiAdvisoryService';
import { fetchOpenMeteoHourly } from '../services/openMeteoService';
import { fetchCurrentAqi } from '../services/waqiService';
import type { AqiFetchResult, AqiStandard, OpenMeteoData } from '../types/aqi';
import type { UserProfile } from '../types/profile';
import { getDisplayAqi } from '../utils/aqiAdvisory';
import { getBestVentilationWindow } from '../utils/aqiPolicy';

const POLL_INTERVAL_MS = 5 * 60 * 1000;

interface UseAirQualityDataParams {
  profile: UserProfile;
  onResolvedLocationMeta?: (meta: {
    city: string;
    stationName: string;
    lat: number;
    lng: number;
  }) => void;
  onHeaderSummaryChange?: (summary: {
    city: string;
    aqi: number | '-';
  }) => void;
}

/**
 * Orchestrates live WAQI fetching, Open-Meteo hourly forecasts,
 * AQI scale selection, and profile-synced Gemini AI advisory caching.
 */
export function useAirQualityData({
  profile,
  onResolvedLocationMeta,
  onHeaderSummaryChange,
}: UseAirQualityDataParams) {
  const [result, setResult] = useState<AqiFetchResult | null>(null);
  const [openMeteo, setOpenMeteo] = useState<OpenMeteoData | null>(null);
  const [aqiStandard, setAqiStandard] = useState<AqiStandard>('us_epa');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [aiAdvisory, setAiAdvisory] = useState<CachedAiAdvisory | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const lastSyncedProfileHashRef = useRef<string>(computeProfileHash(profile));
  const aiRequestIdRef = useRef<number>(0);

  const displayAqi = result ? getDisplayAqi(result.data.aqi, aqiStandard) : '-';

  const bestWindow = useMemo(
    () =>
      openMeteo
        ? getBestVentilationWindow(openMeteo.hourly, displayAqi, aqiStandard)
        : null,
    [openMeteo, displayAqi, aqiStandard]
  );

  const loadAqi = useCallback(
    async (isManualRefresh = false, signal?: AbortSignal) => {
      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const fetched = await fetchCurrentAqi(profile.location, signal);
        setResult(fetched);

        const [stationLat, stationLng] = fetched.data.city.geo ?? [];
        const resolvedLat =
          profile.location.coordinates?.latitude ?? stationLat;
        const resolvedLng =
          profile.location.coordinates?.longitude ?? stationLng;

        if (
          typeof stationLat === 'number' &&
          typeof stationLng === 'number' &&
          onResolvedLocationMeta
        ) {
          const shortCity =
            fetched.data.city.name.split(',')[0]?.trim() ||
            fetched.data.city.name;
          onResolvedLocationMeta({
            city: profile.location.city || shortCity,
            stationName: fetched.data.city.name,
            lat: resolvedLat,
            lng: resolvedLng,
          });
        }

        if (
          typeof resolvedLat === 'number' &&
          typeof resolvedLng === 'number'
        ) {
          fetchOpenMeteoHourly(resolvedLat, resolvedLng, signal)
            .then(setOpenMeteo)
            .catch(() => {});
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load live air quality data.'
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [profile.location, onResolvedLocationMeta]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAqi(false, controller.signal);
    return () => controller.abort();
  }, [loadAqi]);

  useEffect(() => {
    if (profile.location.preference !== 'always') return;
    const timer = window.setInterval(() => {
      void loadAqi(true);
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [profile.location.preference, loadAqi]);

  const runAiSync = useCallback(
    async (
      targetProfile: UserProfile,
      aqiData: AqiFetchResult['data'],
      standard: AqiStandard,
      windowInfo: OpenMeteoData['bestWindow'],
      force = false,
      signal?: AbortSignal
    ) => {
      if (typeof aqiData.aqi !== 'number') return;

      const requestId = ++aiRequestIdRef.current;

      const cached = force
        ? null
        : getCachedAiAdvisory(targetProfile, aqiData.aqi, standard);
      if (cached) {
        if (requestId === aiRequestIdRef.current) {
          setAiAdvisory(cached);
          setAiError(null);
          setIsAiLoading(false);
        }
        return;
      }

      setAiAdvisory(null);
      setIsAiLoading(true);
      setAiError(null);

      try {
        const fresh = await generateAiAdvisory(
          aqiData,
          targetProfile,
          standard,
          windowInfo,
          signal
        );
        if (requestId === aiRequestIdRef.current) {
          setAiAdvisory(fresh);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        if (requestId === aiRequestIdRef.current) {
          setAiAdvisory(
            buildDeterministicFallbackAdvisory(
              aqiData,
              targetProfile,
              standard,
              windowInfo
            )
          );
          setAiError(null);
        }
      } finally {
        if (requestId === aiRequestIdRef.current) {
          setIsAiLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!result) return;
    const currentHash = computeProfileHash(profile);
    if (currentHash !== lastSyncedProfileHashRef.current) {
      lastSyncedProfileHashRef.current = currentHash;
      setAiAdvisory(null);
    }

    const controller = new AbortController();
    void runAiSync(
      profile,
      result.data,
      aqiStandard,
      bestWindow,
      false,
      controller.signal
    );
    return () => controller.abort();
  }, [profile, result, aqiStandard, bestWindow, runAiSync]);

  useEffect(() => {
    if (!onHeaderSummaryChange || !result) return;
    const cityShort =
      result.data.city.name.split(',')[0]?.trim() || result.data.city.name;
    onHeaderSummaryChange({
      city: cityShort,
      aqi: getDisplayAqi(result.data.aqi, aqiStandard),
    });
  }, [result, aqiStandard, onHeaderSummaryChange]);

  return {
    result,
    openMeteo,
    aqiStandard,
    setAqiStandard,
    isLoading,
    isRefreshing,
    error,
    aiAdvisory,
    isAiLoading,
    aiError,
    displayAqi,
    bestWindow,
    loadAqi,
    runAiSync,
  };
}
