import { NONE_HEALTH_OPTION } from '../constants/onboardingOptions';
import type {
  AqiStandard,
  BestOutdoorWindow,
  OpenMeteoHourlyPoint,
} from '../types/aqi';
import type { UserProfile } from '../types/profile';

export interface AqiCategoryMeta {
  label: string;
  description: string;
  pillBg: string;
  pillText: string;
  accentColor: string;
  barColor: string;
  severityLevel: 'good' | 'moderate' | 'sensitive' | 'unhealthy' | 'severe';
}

export function getAqiCategory(
  aqi: number | '-',
  standard: AqiStandard = 'us_epa'
): AqiCategoryMeta {
  if (aqi === '-' || Number.isNaN(aqi)) {
    return {
      label: 'Unavailable',
      description: 'Live AQI reading is temporarily unavailable from this station.',
      pillBg: 'bg-[#F0F4F9]',
      pillText: 'text-[#444746]',
      accentColor: '#747775',
      barColor: '#747775',
      severityLevel: 'moderate',
    };
  }

  if (standard === 'india_naqi') {
    if (aqi <= 50) {
      return {
        label: 'Good',
        description: 'Minimal health impact under India NAQI (0–50).',
        pillBg: 'bg-[#E6F4EA]',
        pillText: 'text-[#137333]',
        accentColor: '#137333',
        barColor: '#137333',
        severityLevel: 'good',
      };
    }
    if (aqi <= 100) {
      return {
        label: 'Satisfactory',
        description: 'Minor breathing discomfort possible only for sensitive people (51–100).',
        pillBg: 'bg-[#E6F4EA]',
        pillText: 'text-[#1E8E3E]',
        accentColor: '#34A853',
        barColor: '#34A853',
        severityLevel: 'good',
      };
    }
    if (aqi <= 200) {
      return {
        label: 'Moderate',
        description: 'Breathing discomfort for people with asthma, lung, or heart conditions (101–200).',
        pillBg: 'bg-[#FEF7E0]',
        pillText: 'text-[#B06000]',
        accentColor: '#F9AB00',
        barColor: '#F9AB00',
        severityLevel: 'moderate',
      };
    }
    if (aqi <= 300) {
      return {
        label: 'Poor',
        description: 'Breathing discomfort to most people on prolonged exposure (201–300).',
        pillBg: 'bg-[#FEEFE3]',
        pillText: 'text-[#B06000]',
        accentColor: '#E37400',
        barColor: '#E37400',
        severityLevel: 'sensitive',
      };
    }
    if (aqi <= 400) {
      return {
        label: 'Very Poor',
        description: 'Respiratory illness risk on prolonged exposure; limit outdoor activity (301–400).',
        pillBg: 'bg-[#FCE8E6]',
        pillText: 'text-[#B3261E]',
        accentColor: '#D93025',
        barColor: '#D93025',
        severityLevel: 'unhealthy',
      };
    }
    return {
      label: 'Severe',
      description: 'Affects healthy people and seriously impacts those with existing conditions (401+).',
      pillBg: 'bg-[#F9DEDC]',
      pillText: 'text-[#410E0B]',
      accentColor: '#8C1D18',
      barColor: '#8C1D18',
      severityLevel: 'severe',
    };
  }

  // US EPA AQI
  if (aqi <= 50) {
    return {
      label: 'Good',
      description: 'Air quality is satisfactory with little or no health risk.',
      pillBg: 'bg-[#E6F4EA]',
      pillText: 'text-[#137333]',
      accentColor: '#1E8E3E',
      barColor: '#1E8E3E',
      severityLevel: 'good',
    };
  }
  if (aqi <= 100) {
    return {
      label: 'Moderate',
      description: 'Acceptable air quality; unusually sensitive individuals should monitor symptoms.',
      pillBg: 'bg-[#FEF7E0]',
      pillText: 'text-[#B06000]',
      accentColor: '#F9AB00',
      barColor: '#F9AB00',
      severityLevel: 'moderate',
    };
  }
  if (aqi <= 150) {
    return {
      label: 'Sensitive Groups',
      description: 'Members of sensitive groups may experience health effects.',
      pillBg: 'bg-[#FEEFE3]',
      pillText: 'text-[#B06000]',
      accentColor: '#E37400',
      barColor: '#E37400',
      severityLevel: 'sensitive',
    };
  }
  if (aqi <= 200) {
    return {
      label: 'Unhealthy',
      description: 'Everyone may begin to experience health effects; limit prolonged outdoor exertion.',
      pillBg: 'bg-[#FCE8E6]',
      pillText: 'text-[#B3261E]',
      accentColor: '#D93025',
      barColor: '#D93025',
      severityLevel: 'unhealthy',
    };
  }
  if (aqi <= 300) {
    return {
      label: 'Very Unhealthy',
      description: 'Health alert: everyone may experience more serious health effects.',
      pillBg: 'bg-[#FCE8E6]',
      pillText: 'text-[#8C1D18]',
      accentColor: '#A50E0E',
      barColor: '#A50E0E',
      severityLevel: 'severe',
    };
  }
  return {
    label: 'Hazardous',
    description: 'Emergency conditions: avoid all outdoor physical activity.',
    pillBg: 'bg-[#F9DEDC]',
    pillText: 'text-[#410E0B]',
    accentColor: '#8C1D18',
    barColor: '#8C1D18',
    severityLevel: 'severe',
  };
}

export interface QuickActionChip {
  id: 'outdoor' | 'mask' | 'windows' | 'precaution';
  label: string;
  value: string;
  tone: 'good' | 'caution' | 'alert';
}

export function getDeterministicQuickActions(
  aqi: number | '-',
  profile: UserProfile
): QuickActionChip[] {
  const hasSensitiveCondition =
    profile.healthSensitivities.length > 0 &&
    !profile.healthSensitivities.includes(NONE_HEALTH_OPTION);

  const hasAsthmaOrHeart = profile.healthSensitivities.some(
    (s) =>
      s === 'Asthma' ||
      s === 'COPD / Chronic Bronchitis' ||
      s === 'Heart / Cardiovascular Condition'
  );

  if (aqi === '-' || Number.isNaN(aqi)) {
    return [
      { id: 'outdoor', label: 'Outdoor Activity', value: 'Check local haze', tone: 'caution' },
      { id: 'mask', label: 'Mask', value: 'Optional', tone: 'caution' },
      { id: 'windows', label: 'Windows', value: 'Normal', tone: 'good' },
      { id: 'precaution', label: 'Precaution', value: 'Monitor symptoms', tone: 'caution' },
    ];
  }

  if (aqi <= 50) {
    return [
      { id: 'outdoor', label: 'Outdoor Activity', value: 'Safe for all', tone: 'good' },
      { id: 'mask', label: 'Mask', value: 'Not needed', tone: 'good' },
      { id: 'windows', label: 'Windows', value: 'Keep open', tone: 'good' },
      {
        id: 'precaution',
        label: hasAsthmaOrHeart ? 'Inhaler / Meds' : 'Precaution',
        value: hasAsthmaOrHeart ? 'Routine carry' : 'No restrictions',
        tone: 'good',
      },
    ];
  }

  if (aqi <= 100) {
    return [
      {
        id: 'outdoor',
        label: 'Outdoor Activity',
        value: hasSensitiveCondition ? 'Pace exertion' : 'Generally safe',
        tone: hasSensitiveCondition ? 'caution' : 'good',
      },
      { id: 'mask', label: 'Mask', value: 'Not required', tone: 'good' },
      { id: 'windows', label: 'Windows', value: 'Okay away from traffic', tone: 'good' },
      {
        id: 'precaution',
        label: hasAsthmaOrHeart ? 'Inhaler / Meds' : 'Precaution',
        value: hasAsthmaOrHeart ? 'Keep meds handy' : 'Avoid peak traffic',
        tone: hasSensitiveCondition ? 'caution' : 'good',
      },
    ];
  }

  if (aqi <= 150) {
    return [
      {
        id: 'outdoor',
        label: 'Outdoor Activity',
        value: hasSensitiveCondition ? 'Reduce prolonged time' : 'Take breaks',
        tone: 'caution',
      },
      { id: 'mask', label: 'Mask', value: 'Optional on commutes', tone: 'caution' },
      { id: 'windows', label: 'Windows', value: 'Close during peak hours', tone: 'caution' },
      {
        id: 'precaution',
        label: hasAsthmaOrHeart ? 'Inhaler / Meds' : 'Precaution',
        value: hasAsthmaOrHeart ? 'Carry rescue inhaler' : 'Monitor irritation',
        tone: 'caution',
      },
    ];
  }

  if (aqi <= 200) {
    return [
      { id: 'outdoor', label: 'Outdoor Activity', value: 'Limit exercise', tone: 'alert' },
      { id: 'mask', label: 'Mask', value: 'N95 / KN95 outdoors', tone: 'alert' },
      { id: 'windows', label: 'Windows', value: 'Keep closed', tone: 'alert' },
      {
        id: 'precaution',
        label: hasAsthmaOrHeart ? 'Inhaler / Meds' : 'Precaution',
        value: 'Prefer indoor air',
        tone: 'alert',
      },
    ];
  }

  return [
    { id: 'outdoor', label: 'Outdoor Activity', value: 'Stay indoors', tone: 'alert' },
    { id: 'mask', label: 'Mask', value: 'N95 required outside', tone: 'alert' },
    { id: 'windows', label: 'Windows', value: 'Keep sealed + purify', tone: 'alert' },
    {
      id: 'precaution',
      label: hasAsthmaOrHeart ? 'Inhaler / Meds' : 'Precaution',
      value: 'Avoid all exertion',
      tone: 'alert',
    },
  ];
}

export const STRICT_AQI_RULES_TEXT = `STRICT AQI ADVICE CONSISTENCY RULES (MUST FOLLOW):
- AQI 0-50: Safe for all outdoor activities. No mask needed.
- AQI 51-100: Generally safe for most people. Sensitive users (Asthma/COPD/Heart) should keep rescue medication handy and avoid peak-traffic intense exertion; NEVER recommend N95 masks at AQI 51-100.
- AQI 101-150: Reduce prolonged outdoor exertion for sensitive groups; well-fitting mask is optional during long commutes.
- AQI 151-200: Recommend well-fitting N95/KN95 mask outdoors, keep windows closed, limit outdoor exercise.
- AQI 201+: Strongly advise staying indoors, wearing N95 if going out, and avoiding outdoor exercise.`;

export function hasHighRiskCondition(profile: UserProfile): boolean {
  return profile.healthSensitivities.some(
    (s) =>
      s === 'Asthma' ||
      s === 'COPD / Chronic Bronchitis' ||
      s === 'Heart / Cardiovascular Condition'
  );
}

export interface PollutantMeta {
  key: string;
  shortLabel: string;
  fullName: string;
  unit: string;
  maxScale: number;
  safeLimitValue: number;
  safeLimitLabel: string;
  tooltip: string;
}

export const POLLUTANT_LIST: readonly PollutantMeta[] = [
  {
    key: 'pm25',
    shortLabel: 'PM2.5',
    fullName: 'Fine Particulate Matter',
    unit: 'AQI',
    maxScale: 200,
    safeLimitValue: 50,
    safeLimitLabel: 'WHO 24h safe: 15 µg/m³ (~50 AQI)',
    tooltip: 'Microscopic particles under 2.5 microns that can travel deep into the lungs and bloodstream.',
  },
  {
    key: 'pm10',
    shortLabel: 'PM10',
    fullName: 'Coarse Particulate Matter',
    unit: 'AQI',
    maxScale: 200,
    safeLimitValue: 50,
    safeLimitLabel: 'WHO 24h safe: 45 µg/m³ (~50 AQI)',
    tooltip: 'Inhalable dust, pollen, and road particles under 10 microns that irritate the nose and airways.',
  },
  {
    key: 'o3',
    shortLabel: 'O₃',
    fullName: 'Ground-level Ozone',
    unit: 'AQI',
    maxScale: 150,
    safeLimitValue: 50,
    safeLimitLabel: 'WHO 8h safe: 100 µg/m³ (~50 AQI)',
    tooltip: 'A reactive gas formed when sunlight interacts with vehicle and industrial emissions; peaks in afternoons.',
  },
  {
    key: 'no2',
    shortLabel: 'NO₂',
    fullName: 'Nitrogen Dioxide',
    unit: 'AQI',
    maxScale: 150,
    safeLimitValue: 50,
    safeLimitLabel: 'WHO 24h safe: 25 µg/m³ (~50 AQI)',
    tooltip: 'A traffic-related gas from fuel combustion that can inflame airways and worsen asthma symptoms.',
  },
  {
    key: 'so2',
    shortLabel: 'SO₂',
    fullName: 'Sulfur Dioxide',
    unit: 'AQI',
    maxScale: 100,
    safeLimitValue: 40,
    safeLimitLabel: 'WHO 24h safe: 40 µg/m³',
    tooltip: 'An industrial gas from burning sulfur-containing fuels that can trigger throat irritation and coughing.',
  },
  {
    key: 'co',
    shortLabel: 'CO',
    fullName: 'Carbon Monoxide',
    unit: 'AQI',
    maxScale: 50,
    safeLimitValue: 25,
    safeLimitLabel: 'WHO 24h safe: 4 mg/m³',
    tooltip: 'A colorless gas from incomplete combustion in vehicles that reduces oxygen delivery in the body.',
  },
] as const;

export function formatPollutantName(code?: string): string {
  if (!code) return 'N/A';
  const match = POLLUTANT_LIST.find((p) => p.key === code.toLowerCase());
  return match ? match.shortLabel : code.toUpperCase();
}

export function formatStationTimestamp(isoString: string, fallbackStr: string): {
  label: string;
  isDelayed: boolean;
  isStale3h: boolean;
  hoursAgo: number;
} {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return {
      label: `Updated ${fallbackStr}`,
      isDelayed: false,
      isStale3h: false,
      hoursAgo: 0,
    };
  }

  const localTime = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  const diffMs = Math.max(0, Date.now() - parsed.getTime());
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);

  let relative = 'just now';
  if (diffHours >= 24) {
    const days = Math.floor(diffHours / 24);
    relative = `${days}d ago`;
  } else if (diffHours >= 1) {
    relative = `${diffHours}h ago`;
  } else if (diffMins >= 1) {
    relative = `${diffMins}m ago`;
  }

  return {
    label: `Updated ${localTime} · ${relative}`,
    isDelayed: diffMs > 2 * 60 * 60 * 1000,
    isStale3h: diffMs > 3 * 60 * 60 * 1000,
    hoursAgo: diffHours,
  };
}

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

export function getDisplayAqi(
  rawUsAqi: number | '-',
  standard: AqiStandard
): number | '-' {
  if (rawUsAqi === '-' || Number.isNaN(rawUsAqi)) return '-';
  return standard === 'india_naqi'
    ? convertUsAqiToIndiaNaqi(rawUsAqi)
    : rawUsAqi;
}

export interface AqiScaleSegment {
  label: string;
  rangeText: string;
  min: number;
  max: number;
  color: string;
}

export const US_EPA_SCALE_SEGMENTS: readonly AqiScaleSegment[] = [
  { label: 'Good', rangeText: '0–50', min: 0, max: 50, color: '#1E8E3E' },
  { label: 'Moderate', rangeText: '51–100', min: 50, max: 100, color: '#F9AB00' },
  { label: 'Sensitive', rangeText: '101–150', min: 100, max: 150, color: '#E37400' },
  { label: 'Unhealthy', rangeText: '151–200', min: 150, max: 200, color: '#D93025' },
  { label: 'Very Unhealthy', rangeText: '201–300', min: 200, max: 300, color: '#A50E0E' },
  { label: 'Hazardous', rangeText: '301+', min: 300, max: 500, color: '#680000' },
];

export const INDIA_NAQI_SCALE_SEGMENTS: readonly AqiScaleSegment[] = [
  { label: 'Good', rangeText: '0–50', min: 0, max: 50, color: '#137333' },
  { label: 'Satisfactory', rangeText: '51–100', min: 50, max: 100, color: '#34A853' },
  { label: 'Moderate', rangeText: '101–200', min: 100, max: 200, color: '#F9AB00' },
  { label: 'Poor', rangeText: '201–300', min: 200, max: 300, color: '#E37400' },
  { label: 'Very Poor', rangeText: '301–400', min: 300, max: 400, color: '#D93025' },
  { label: 'Severe', rangeText: '401+', min: 400, max: 500, color: '#8C1D18' },
];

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

export function pm25UgToIndiaNaqi(pm25Ug: number): number {
  if (!Number.isFinite(pm25Ug) || pm25Ug <= 0) return 0;
  if (pm25Ug <= 30) return Math.round((pm25Ug / 30) * 50);
  if (pm25Ug <= 60) return Math.round(((pm25Ug - 30) / 30) * 50 + 50);
  if (pm25Ug <= 90) return Math.round(((pm25Ug - 60) / 30) * 100 + 100);
  if (pm25Ug <= 120) return Math.round(((pm25Ug - 90) / 30) * 100 + 200);
  if (pm25Ug <= 250) return Math.round(((pm25Ug - 120) / 130) * 100 + 300);
  return Math.round(((pm25Ug - 250) / 250) * 100 + 400);
}

export function pm25UgToUsAqi(pm25Ug: number): number {
  if (!Number.isFinite(pm25Ug) || pm25Ug <= 0) return 0;
  if (pm25Ug <= 12.0) return Math.round((pm25Ug / 12.0) * 50);
  if (pm25Ug <= 35.4) return Math.round(((pm25Ug - 12.1) / 23.3) * 49 + 51);
  if (pm25Ug <= 55.4) return Math.round(((pm25Ug - 35.5) / 19.9) * 49 + 101);
  if (pm25Ug <= 150.4) return Math.round(((pm25Ug - 55.5) / 94.9) * 49 + 151);
  if (pm25Ug <= 250.4) return Math.round(((pm25Ug - 150.5) / 99.9) * 99 + 201);
  return Math.round(((pm25Ug - 250.5) / 249.9) * 199 + 301);
}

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
    .filter((item): item is { point: OpenMeteoHourlyPoint; val: number } =>
      typeof item.val === 'number'
    );

  const pool =
    daytime.length >= 3
      ? daytime
      : hourlyData
          .map((p) => ({ point: p, val: getHourlyPointAqi(p, standard) }))
          .filter((item): item is { point: OpenMeteoHourlyPoint; val: number } =>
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

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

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

export interface DailyForecastSummary {
  day: string;
  min: number;
  avg: number;
  max: number;
}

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
