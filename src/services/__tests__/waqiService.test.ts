import { describe, expect, it, vi, afterEach } from 'vitest';
import type { LocationState } from '../../types/profile';
import { formatStationTimestamp } from '../../utils/aqiAdvisory';
import { fetchCurrentAqi } from '../waqiService';

function makeLocation(overrides: Partial<LocationState> = {}): LocationState {
  return {
    preference: 'while_using',
    status: 'granted',
    coordinates: {
      latitude: 12.30518,
      longitude: 76.65536,
      capturedAt: new Date().toISOString(),
    },
    city: 'Mysuru',
    ...overrides,
  };
}

describe('fetchCurrentAqi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('falls back to closer local station when WAQI geo lookup snaps >25 km away', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/feed/geo:')) {
        return new Response(
          JSON.stringify({
            status: 'ok',
            data: {
              aqi: 76,
              idx: 8190,
              city: {
                geo: [12.91735, 77.62281],
                name: 'Silk Board, Bengaluru, India',
              },
              time: {
                s: '2026-11-28 09:00:00',
                tz: '+05:30',
                iso: new Date().toISOString(),
              },
              iaqi: {},
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/map/bounds/')) {
        return new Response(
          JSON.stringify({
            status: 'ok',
            data: [{ uid: 12439, lat: 12.21041, lon: 76.37376, aqi: '36' }],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/search/')) {
        return new Response(
          JSON.stringify({
            status: 'ok',
            data: [
              {
                uid: 12439,
                aqi: '36',
                station: { geo: [12.21041, 76.37376] },
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/feed/@12439/')) {
        return new Response(
          JSON.stringify({
            status: 'ok',
            data: {
              aqi: 36,
              idx: 12439,
              city: {
                geo: [12.21041, 76.37376],
                name: 'Hebbal 1st Stage, Mysuru, India',
              },
              time: {
                s: '2026-11-28 06:00:00',
                tz: '+05:30',
                iso: new Date().toISOString(),
              },
              iaqi: {},
            },
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchCurrentAqi(makeLocation());
    expect(result.sourceMode).toBe('coordinates');
    expect(result.data.city.name).toBe('Hebbal 1st Stage, Mysuru, India');
    expect(result.data.aqi).toBe(36);
  });

  it('throws a clean error when WAQI returns an HTTP failure or error status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Server Error', { status: 503 }))
    );
    await expect(fetchCurrentAqi(makeLocation())).rejects.toThrow(
      'Air quality service returned HTTP 503.'
    );

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ status: 'error', data: 'Unknown station' }),
            {
              status: 200,
            }
          )
      )
    );
    await expect(fetchCurrentAqi(makeLocation())).rejects.toThrow(
      'Unknown station'
    );
  });
});

describe('formatStationTimestamp stale-reading detection', () => {
  it('flags readings older than 3 hours as stale', () => {
    const fiveHoursAgo = new Date(
      Date.now() - 5 * 60 * 60 * 1000
    ).toISOString();
    const res = formatStationTimestamp(fiveHoursAgo, '9:00 AM');
    expect(res.isStale3h).toBe(true);
    expect(res.isDelayed).toBe(true);
    expect(res.hoursAgo).toBeGreaterThanOrEqual(5);
  });

  it('does not flag fresh readings as stale', () => {
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const res = formatStationTimestamp(thirtyMinsAgo, '1:00 PM');
    expect(res.isStale3h).toBe(false);
    expect(res.isDelayed).toBe(false);
  });
});
