import { describe, expect, it } from 'vitest';
import type { OpenMeteoHourlyPoint } from '../../types/aqi';
import {
  convertUsAqiToIndiaNaqi,
  getBestVentilationWindow,
  getDisplayAqi,
  getHourlyPointAqi,
  getHourlyTodaySummary,
  getLocalDateKey,
  getMultiDayForecastFromHourly,
  getScaleMarkerPercent,
  INDIA_NAQI_SCALE_SEGMENTS,
  pm25UgToIndiaNaqi,
  pm25UgToUsAqi,
  US_EPA_SCALE_SEGMENTS,
} from '../aqiScales';

function makeHourlyPoints(
  aqis: number[],
  dayStr?: string
): OpenMeteoHourlyPoint[] {
  const day = dayStr ?? getLocalDateKey();
  return aqis.map((usAqi, idx) => {
    const hour24 = 6 + idx;
    const period = hour24 >= 12 ? 'PM' : 'AM';
    const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    return {
      timeIso: `${day}T${String(hour24).padStart(2, '0')}:00`,
      hourLabel: `${hour12} ${period}`,
      hour24,
      usAqi,
      pm25: usAqi * 0.4,
      windSpeed: 10,
      uvIndex: 3,
    };
  });
}

describe('aqiScales conversions and forecast helpers', () => {
  it('converts US EPA boundary values (0, 50, 100, 150, 200, 300, 500) to India NAQI', () => {
    expect(convertUsAqiToIndiaNaqi(0)).toBe(0);
    expect(convertUsAqiToIndiaNaqi(50)).toBe(20);
    expect(convertUsAqiToIndiaNaqi(100)).toBe(59);
    expect(convertUsAqiToIndiaNaqi(150)).toBe(92);
    expect(convertUsAqiToIndiaNaqi(200)).toBe(323);
    expect(convertUsAqiToIndiaNaqi(300)).toBe(400);
    expect(convertUsAqiToIndiaNaqi(500)).toBe(500);
  });

  it('normalizes display AQI and PM2.5 concentrations for both standards', () => {
    expect(getDisplayAqi('-', 'us_epa')).toBe('-');
    expect(getDisplayAqi(Number.NaN, 'india_naqi')).toBe('-');
    expect(getDisplayAqi(120, 'us_epa')).toBe(120);
    expect(getDisplayAqi(120, 'india_naqi')).toBe(convertUsAqiToIndiaNaqi(120));

    expect(pm25UgToIndiaNaqi(0)).toBe(0);
    expect(pm25UgToIndiaNaqi(60)).toBe(100);
    expect(pm25UgToIndiaNaqi(250)).toBe(400);
    expect(pm25UgToUsAqi(0)).toBe(0);
    expect(pm25UgToUsAqi(35.4)).toBe(100);
    expect(pm25UgToUsAqi(250.4)).toBe(300);
  });

  it('computes scale marker percentages within [2, 98]', () => {
    expect(getScaleMarkerPercent(0, US_EPA_SCALE_SEGMENTS)).toBe(2);
    expect(getScaleMarkerPercent(25, US_EPA_SCALE_SEGMENTS)).toBeCloseTo(
      8.33,
      1
    );
    expect(
      getScaleMarkerPercent(450, INDIA_NAQI_SCALE_SEGMENTS)
    ).toBeGreaterThan(85);
    expect(getScaleMarkerPercent(500, INDIA_NAQI_SCALE_SEGMENTS)).toBe(98);
  });

  it('extracts hourly AQI, best ventilation window, today summary, and 5-day forecast', () => {
    const points = makeHourlyPoints([120, 110, 40, 35, 38, 90]);
    expect(getHourlyPointAqi(points[0], 'us_epa')).toBe(120);
    expect(getHourlyPointAqi(points[0], 'india_naqi')).toBeGreaterThan(0);

    const best = getBestVentilationWindow(points, 'us_epa');
    expect(best).not.toBeNull();
    expect(best?.startLabel).toBe('8 AM');
    expect(best?.isHighPollution).toBe(false);

    const highBest = getBestVentilationWindow(
      makeHourlyPoints([220, 210, 215, 230]),
      'us_epa'
    );
    expect(highBest?.isHighPollution).toBe(true);

    const summary = getHourlyTodaySummary(points, 'us_epa');
    expect(summary).toEqual({ min: 35, avg: 72, max: 120 });

    const multiDay = getMultiDayForecastFromHourly(
      [
        ...makeHourlyPoints([40, 50], '2026-11-28'),
        ...makeHourlyPoints([60, 80], '2026-11-29'),
      ],
      'us_epa'
    );
    expect(multiDay).toHaveLength(2);
    expect(multiDay[1].avg).toBe(70);
  });
});
