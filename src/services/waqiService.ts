import type { AqiFetchResult, WaqiApiResponse, WaqiData } from '../types/aqi';
import type { LocationState } from '../types/profile';

const WAQI_TOKEN =
  (import.meta.env.VITE_WAQI_TOKEN as string | undefined)?.trim() ?? '';
const WAQI_BASE_URL = 'https://api.waqi.info';

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchFeedByUid(
  uid: number,
  signal?: AbortSignal
): Promise<WaqiData | null> {
  try {
    const res = await fetch(
      `${WAQI_BASE_URL}/feed/@${uid}/?token=${WAQI_TOKEN}`,
      {
        signal,
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as WaqiApiResponse;
    if (json.status !== 'ok' || typeof json.data === 'string') return null;
    return json.data;
  } catch {
    return null;
  }
}

async function findCloserStation(
  lat: number,
  lng: number,
  cityName: string | undefined,
  currentDistanceKm: number,
  signal?: AbortSignal
): Promise<WaqiData | null> {
  interface Candidate {
    uid: number;
    distKm: number;
  }
  const candidates: Candidate[] = [];

  try {
    // 1. Search within ~55 km bounding box around coordinates
    const boundsUrl = `${WAQI_BASE_URL}/map/bounds/?latlng=${lat - 0.5},${lng - 0.5},${lat + 0.5},${lng + 0.5}&token=${WAQI_TOKEN}`;
    const res = await fetch(boundsUrl, { signal });
    if (res.ok) {
      const json = (await res.json()) as {
        status: string;
        data?: Array<{ uid: number; lat: number; lon: number; aqi: string }>;
      };
      if (json.status === 'ok' && Array.isArray(json.data)) {
        for (const s of json.data) {
          if (
            s.aqi &&
            s.aqi !== '-' &&
            Number.isFinite(s.lat) &&
            Number.isFinite(s.lon)
          ) {
            candidates.push({
              uid: s.uid,
              distKm: haversineKm(lat, lng, s.lat, s.lon),
            });
          }
        }
      }
    }
  } catch {
    // Ignore bounds error
  }

  // 2. Also check city keyword search if cityName is available (catches stations like Mysuru)
  if (cityName && cityName.trim().length >= 2) {
    try {
      const searchUrl = `${WAQI_BASE_URL}/search/?keyword=${encodeURIComponent(cityName.trim())}&token=${WAQI_TOKEN}`;
      const res = await fetch(searchUrl, { signal });
      if (res.ok) {
        const json = (await res.json()) as {
          status: string;
          data?: Array<{
            uid: number;
            aqi: string;
            station?: { geo?: [number, number] };
          }>;
        };
        if (json.status === 'ok' && Array.isArray(json.data)) {
          for (const s of json.data) {
            const geo = s.station?.geo;
            if (
              s.aqi &&
              s.aqi !== '-' &&
              Array.isArray(geo) &&
              geo.length === 2
            ) {
              candidates.push({
                uid: s.uid,
                distKm: haversineKm(lat, lng, geo[0], geo[1]),
              });
            }
          }
        }
      }
    } catch {
      // Ignore search error
    }
  }

  candidates.sort((a, b) => a.distKm - b.distKm);
  const best = candidates[0];
  if (!best || best.distKm >= currentDistanceKm - 5) {
    return null;
  }

  return fetchFeedByUid(best.uid, signal);
}

/**
 * Fetches live air quality data from WAQI.
 * Uses exact browser coordinates when granted, and verifies the returned station
 * isn't a far-away metro fallback when a closer local station exists.
 */
export async function fetchCurrentAqi(
  location: LocationState,
  signal?: AbortSignal
): Promise<AqiFetchResult> {
  const hasCoords =
    location.status === 'granted' && location.coordinates !== null;

  const endpoint = hasCoords
    ? `${WAQI_BASE_URL}/feed/geo:${location.coordinates!.latitude};${location.coordinates!.longitude}/?token=${WAQI_TOKEN}`
    : `${WAQI_BASE_URL}/feed/here/?token=${WAQI_TOKEN}`;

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

  let finalData = payload.data;

  // If WAQI geo lookup snapped to a distant metro station (>25 km away), check for a closer local station
  if (hasCoords && location.coordinates && finalData.city?.geo?.length === 2) {
    const distKm = haversineKm(
      location.coordinates.latitude,
      location.coordinates.longitude,
      finalData.city.geo[0],
      finalData.city.geo[1]
    );
    if (distKm > 25) {
      const closer = await findCloserStation(
        location.coordinates.latitude,
        location.coordinates.longitude,
        location.city,
        distKm,
        signal
      );
      if (closer) {
        finalData = closer;
      }
    }
  }

  return {
    data: finalData,
    sourceMode: hasCoords ? 'coordinates' : 'ip',
  };
}
