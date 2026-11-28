import type { AqiFetchResult, WaqiApiResponse } from '../types/aqi';
import type { LocationState } from '../types/profile';

const WAQI_TOKEN =
  (import.meta.env.VITE_WAQI_TOKEN as string | undefined)?.trim() ?? '';
const WAQI_BASE_URL = 'https://api.waqi.info/feed';

/**
 * Fetches live air quality data from WAQI.
 * Uses exact browser coordinates when granted, or falls back to IP-based `/feed/here/`.
 */
export async function fetchCurrentAqi(
  location: LocationState,
  signal?: AbortSignal
): Promise<AqiFetchResult> {
  const hasCoords =
    location.status === 'granted' && location.coordinates !== null;

  const endpoint = hasCoords
    ? `${WAQI_BASE_URL}/geo:${location.coordinates!.latitude};${location.coordinates!.longitude}/?token=${WAQI_TOKEN}`
    : `${WAQI_BASE_URL}/here/?token=${WAQI_TOKEN}`;

  const response = await fetch(endpoint, { signal });
  if (!response.ok) {
    throw new Error(`Air quality service returned HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as WaqiApiResponse;
  if (payload.status !== 'ok' || typeof payload.data === 'string') {
    const message =
      typeof payload.data === 'string'
        ? payload.data
        : 'Unable to retrieve air quality data for your area.';
    throw new Error(message);
  }

  return {
    data: payload.data,
    sourceMode: hasCoords ? 'coordinates' : 'ip',
  };
}
