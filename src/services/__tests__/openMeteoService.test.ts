import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchOpenMeteoHourly } from '../openMeteoService';

describe('openMeteoService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses hourly air quality & weather and computes best outdoor window', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            hourly: {
              time: [
                '2026-11-28T07:00',
                '2026-11-28T08:00',
                '2026-11-28T09:00',
                '2026-11-28T13:00',
                '2026-11-28T14:00',
                '2026-11-28T15:00',
              ],
              us_aqi: [95, 90, 88, 35, 30, 32],
              pm2_5: [32, 30, 28, 9, 8, 8.5],
              uv_index: [1, 2, 3, 6, 6, 5],
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            hourly: {
              time: ['2026-11-28T07:00', '2026-11-28T08:00'],
              wind_speed_10m: [11.5, 12.2],
              uv_index: [1.1, 2.2],
            },
          }),
          { status: 200 }
        )
      );

    const data = await fetchOpenMeteoHourly(12.305, 76.655);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(data.hourly).toHaveLength(6);
    expect(data.bestWindow).not.toBeNull();
    expect(data.bestWindow?.startLabel).toBe('1 PM');
    expect(data.bestWindow?.avgAqi).toBe(32);
  });

  it('throws a descriptive error when Open-Meteo air quality returns HTTP error', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }));

    await expect(fetchOpenMeteoHourly(12.3, 76.6)).rejects.toThrow(
      'Open-Meteo returned HTTP 502.'
    );
  });
});
