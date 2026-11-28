import type {
  AqiStandard,
  BestOutdoorWindow,
  OpenMeteoHourlyPoint,
} from '../types/aqi';

/** Segment definition for the 6-band US EPA and India NAQI visual scale bars. */
export interface AqiScaleSegment {
  label: string;
  rangeText: string;
  min: number;
  max: number;
  color: string;
}

/** Aggregated daily PM2.5/AQI forecast summary. */
export interface DailyForecastSummary {
  day: string;
  min: number;
  avg: number;
  max: number;
}

export const US_EPA_SCALE_SEGMENTS: readonly AqiScaleSegment[] = [
  { label: 'Good', rangeText: '0–50', min: 0, max: 50, color: '#1E8E3E' },
  {
    label: 'Moderate',
    rangeText: '51–100',
    min: 50,
    max: 100,
    color: '#F9AB00',
  },
  {
    label: 'Sensitive',
    rangeText: '101–150',
    min: 100,
    max: 150,
    color: '#E37400',
  },
  {
    label: 'Unhealthy',
    rangeText: '151–200',
    min: 150,
    max: 200,
    color: '#D93025',
  },
  {
    label: 'Very Unhealthy',
    rangeText: '201–300',
    min: 200,
    max: 300,
    color: '#A50E0E',
  },
  {
    label: 'Hazardous',
    rangeText: '301+',
    min: 300,
    max: 500,
    color: '#680000',
  },
];

export const INDIA_NAQI_SCALE_SEGMENTS: readonly AqiScaleSegment[] = [
  { label: 'Good', rangeText: '0–50', min: 0, max: 50, color: '#137333' },
  {
    label: 'Satisfactory',
    rangeText: '51–100',
    min: 50,
    max: 100,
    color: '#34A853',
  },
  {
    label: 'Moderate',
    rangeText: '101–200',
    min: 100,
    max: 200,
    color: '#F9AB00',
  },
  { label: 'Poor', rangeText: '201–300', min: 200, max: 300, color: '#E37400' },
  {
    label: 'Very Poor',
    rangeText: '301–400',
    min: 300,
    max: 400,
    color: '#D93025',
  },
  { label: 'Severe', rangeText: '401+', min: 400, max: 500, color: '#8C1D18' },
];

/**
 * Converts a US EPA PM2.5 AQI value to approximate India NAQI (CPCB) value
 * via µg/m³ concentration breakpoints.
 */
export function convertUsAqiToIndiaNaqi(usAqi: number): number {
  if (!Number.isFinite(usAqi) || usAqi <= 0) return 0;

  let pm25Ug: number;
  if (usAqi <= 50) {
    pm25Ug = (usAqi / 50) * 12.0;
  } else if (usAqi <= 100) {
    pm25Ug = ((usAqi - 51) / 49) * (35.4 - 12.1) + 12.1;
  } else if (usAqi <= 150) {
    pm25Ug = ((usAqi - 101) / 49) * (55.4 - 35.5) + 35.5;
  } else if (usAqi <= 200) {
    pm25Ug = ((usAqi - 151) / 49) * (150.4 - 55.5) + 55.5;
  } else if (usAqi <= 300) {
    pm25Ug = ((usAqi - 201) / 99) * (250.4 - 150.5) + 150.5;
  } else {
    pm25Ug = ((usAqi - 301) / 199) * (500.4 - 250.5) + 250.5;
  }

  let naqi: number;
  if (pm25Ug <= 30) {
    naqi = (pm25Ug / 30) * 50;
  } else if (pm25Ug <= 60) {
    naqi = ((pm25Ug - 30) / 30) * 50 + 50;
  } else if (pm25Ug <= 90) {
    naqi = ((pm25Ug - 60) / 30) * 100 + 100;
  } else if (pm25Ug <= 120) {
    naqi = ((pm25Ug - 90) / 30) * 100 + 200;
  } else if (pm25Ug <= 250) {
    naqi = ((pm25Ug - 120) / 130) * 100 + 300;
  } else {
    naqi = ((pm25Ug - 250) / 250) * 100 + 400;
  }

  return Math.round(naqi);
}

/**
 * Returns the AQI value normalized to the requested display standard (`us_epa` or `india_naqi`).
 */
export function getDisplayAqi(
  rawUsAqi: number | '-',
  standard: AqiStandard
): number | '-' {
  if (rawUsAqi === '-' || Number.isNaN(rawUsAqi)) return '-';
  return standard === 'india_naqi'
    ? convertUsAqiToIndiaNaqi(rawUsAqi)
    : rawUsAqi;
}

/**
 * Computes exact marker percentage on an equal-segment 6-band bar
 * so the indicator always aligns inside its matching category color band.
 */
export function getScaleMarkerPercent(
  value: number,
  segments: readonly AqiScaleSegment[]
): number {
  const segCount = segments.length;
  const segWidth = 100 / segCount;

  for (let i = 0; i < segCount; i++) {
    const seg = segments[i];
    if (value <= seg.max || i === segCount - 1) {
      const clamped = Math.min(Math.max(value, seg.min), seg.max);
      const ratio = (clamped - seg.min) / Math.max(seg.max - seg.min, 1);
      return Math.min(Math.max(i * segWidth + ratio * segWidth, 2), 98);
    }
  }
  return 50;
}

/** Converts PM2.5 concentration (µg/m³) to India NAQI (CPCB). */
export function pm25UgToIndiaNaqi(pm25Ug: number): number {
  if (!Number.isFinite(pm25Ug) || pm25Ug <= 0) return 0;
  if (pm25Ug <= 30) return Math.round((pm25Ug / 30) * 50);
  if (pm25Ug <= 60) return Math.round(((pm25Ug - 30) / 30) * 50 + 50);
  if (pm25Ug <= 90) return Math.round(((pm25Ug - 60) / 30) * 100 + 100);
  if (pm25Ug <= 120) return Math.round(((pm25Ug - 90) / 30) * 100 + 200);
  if (pm25Ug <= 250) return Math.round(((pm25Ug - 120) / 130) * 100 + 300);
  return Math.round(((pm25Ug - 250) / 250) * 100 + 400);
}

/** Converts PM2.5 concentration (µg/m³) to US EPA AQI. */
export function pm25UgToUsAqi(pm25Ug: number): number {
  if (!Number.isFinite(pm25Ug) || pm25Ug <= 0) return 0;
  if (pm25Ug <= 12.0) return Math.round((pm25Ug / 12.0) * 50);
  if (pm25Ug <= 35.4) return Math.round(((pm25Ug - 12.1) / 23.3) * 49 + 51);
  if (pm25Ug <= 55.4) return Math.round(((pm25Ug - 35.5) / 19.9) * 49 + 101);
  if (pm25Ug <= 150.4) return Math.round(((pm25Ug - 55.5) / 94.9) * 49 + 151);
  if (pm25Ug <= 250.4) return Math.round(((pm25Ug - 150.5) / 99.9) * 99 + 201);
  return Math.round(((pm25Ug - 250.5) / 249.9) * 199 + 301);
}

/** Extracts the display AQI for a single Open-Meteo hourly forecast point. */
export function getHourlyPointAqi(
  point: OpenMeteoHourlyPoint,
  standard: AqiStandard
): number | null {
  if (standard === 'india_naqi') {
    if (typeof point.pm25 === 'number') {
      return pm25UgToIndiaNaqi(point.pm25);
    }
    if (typeof point.usAqi === 'number') {
      return convertUsAqiToIndiaNaqi(point.usAqi);
    }
    return null;
  }

  if (typeof point.usAqi === 'number') return point.usAqi;
  if (typeof point.pm25 === 'number') return pm25UgToUsAqi(point.pm25);
  return null;
}

/**
 * Scans daytime hours (6 AM - 8 PM) for the lowest 2-3 hour AQI window
 * normalized to the active AQI standard.
 */
export function getBestVentilationWindow(
  hourlyData: OpenMeteoHourlyPoint[],
  standard: AqiStandard
): BestOutdoorWindow | null {
  if (!hourlyData || hourlyData.length === 0) return null;

  const daytime = hourlyData
    .filter((p) => p.hour24 >= 6 && p.hour24 <= 20)
    .map((p) => ({ point: p, val: getHourlyPointAqi(p, standard) }))
    .filter(
      (item): item is { point: OpenMeteoHourlyPoint; val: number } =>
        typeof item.val === 'number'
    );

  const pool =
    daytime.length >= 3
      ? daytime
      : hourlyData
          .map((p) => ({ point: p, val: getHourlyPointAqi(p, standard) }))
          .filter(
            (item): item is { point: OpenMeteoHourlyPoint; val: number } =>
              typeof item.val === 'number'
          );

  if (pool.length < 2) return null;

  const windowSize = pool.length >= 3 ? 3 : 2;
  let bestStartIdx = 0;
  let bestAvg = Number.POSITIVE_INFINITY;

  for (let i = 0; i <= pool.length - windowSize; i++) {
    let sum = 0;
    for (let j = 0; j < windowSize; j++) {
      sum += pool[i + j].val;
    }
    const avg = sum / windowSize;
    if (avg < bestAvg) {
      bestAvg = avg;
      bestStartIdx = i;
    }
  }

  const startPoint = pool[bestStartIdx].point;
  const endPoint = pool[bestStartIdx + windowSize - 1].point;
  const endHour24 = (endPoint.hour24 + 1) % 24;
  const endPeriod = endHour24 >= 12 ? 'PM' : 'AM';
  const endHour12 = endHour24 % 12 === 0 ? 12 : endHour24 % 12;
  const endLabel = `${endHour12} ${endPeriod}`;
  const roundedAvg = Math.round(bestAvg);

  const highThreshold = standard === 'india_naqi' ? 201 : 151;
  const isHighPollution = roundedAvg >= highThreshold;
  const unitLabel = standard === 'india_naqi' ? 'NAQI' : 'AQI';

  const summaryText = isHighPollution
    ? `Lowest-pollution window: ${startPoint.hourLabel} – ${endLabel} (avg ~${roundedAvg} ${unitLabel} · Keep windows closed & wear N95 outdoors)`
    : `${startPoint.hourLabel} – ${endLabel} (avg ~${roundedAvg} ${unitLabel})`;

  return {
    startLabel: startPoint.hourLabel,
    endLabel,
    avgAqi: roundedAvg,
    isHighPollution,
    summaryText,
  };
}

/** Formats a Date as a local `YYYY-MM-DD` key for matching Open-Meteo timestamps. */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Computes today's min, average, and max AQI from hourly forecast points. */
export function getHourlyTodaySummary(
  hourlyData: OpenMeteoHourlyPoint[],
  standard: AqiStandard
): { min: number; avg: number; max: number } | null {
  const todayStr = getLocalDateKey();
  const todayPoints = hourlyData.filter((p) => p.timeIso.startsWith(todayStr));
  const source = todayPoints.length > 0 ? todayPoints : hourlyData.slice(0, 24);

  const values = source
    .map((p) => getHourlyPointAqi(p, standard))
    .filter((v): v is number => typeof v === 'number');

  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const avg = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  return { min, avg, max };
}

/** Groups hourly forecast points into up to 5 daily min/avg/max summaries. */
export function getMultiDayForecastFromHourly(
  hourlyData: OpenMeteoHourlyPoint[],
  standard: AqiStandard
): DailyForecastSummary[] {
  const byDay = new Map<string, number[]>();
  for (const point of hourlyData) {
    const day = point.timeIso.slice(0, 10);
    const val = getHourlyPointAqi(point, standard);
    if (typeof val !== 'number') continue;
    const list = byDay.get(day) ?? [];
    list.push(val);
    byDay.set(day, list);
  }

  const summaries: DailyForecastSummary[] = [];
  for (const [day, values] of byDay.entries()) {
    if (values.length === 0) continue;
    summaries.push({
      day,
      min: Math.min(...values),
      avg: Math.round(values.reduce((a, b) => a + b, 0) / values.length),
      max: Math.max(...values),
    });
  }
  return summaries.slice(0, 5);
}
