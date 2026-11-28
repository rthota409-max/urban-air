import { NONE_HEALTH_OPTION } from '../constants/onboardingOptions';
import type {
  AqiStandard,
  BestOutdoorWindow,
  OpenMeteoHourlyPoint,
} from '../types/aqi';
import type { UserProfile } from '../types/profile';
import {
  getAqiCategory,
  getHourlyPointAqi,
  getLocalDateKey,
  type AqiCategoryMeta,
} from './aqiAdvisory';

export interface QuickActionChip {
  id: 'outdoor' | 'mask' | 'windows' | 'precaution';
  label: string;
  value: string;
  tone: 'good' | 'caution' | 'alert';
}

export interface DeterministicAqiPolicy {
  aqi: number | '-';
  standard: AqiStandard;
  category: AqiCategoryMeta;
  hasHealthCondition: boolean;
  hasAsthma: boolean;
  hasHighRisk: boolean;
  hasPurifier: boolean;
  outdoorSafe: boolean;
  maskRequired: boolean;
  maskGuidance: string;
  outdoorGuidance: string;
  ventilationRule: string;
  precautionGuidance: string;
  quickActions: QuickActionChip[];
  bestWindow: BestOutdoorWindow | null;
}

/**
 * Shared Best Ventilation Window helper across Overview, Forecast, and Routine & Impact.
 * Scans remaining daytime hours (6 AM - 8 PM) for the lowest AQI window.
 * If current AQI is already lower than all upcoming daytime windows, states "Best air right now".
 */
export function getBestVentilationWindow(
  hourlyData: OpenMeteoHourlyPoint[],
  currentAqi: number | '-',
  standard: AqiStandard
): BestOutdoorWindow | null {
  if (!hourlyData || hourlyData.length === 0) return null;

  // Scope strictly to today's local hours so 5-day forecast hours don't bleed into today's window
  const todayStr = getLocalDateKey();
  const todayPoints = hourlyData.filter((p) => p.timeIso.startsWith(todayStr));
  const todayHours =
    todayPoints.length > 0 ? todayPoints : hourlyData.slice(0, 24);

  const nowHour = new Date().getHours();
  const remainingDaytime = todayHours
    .filter((p) => p.hour24 >= Math.max(6, nowHour) && p.hour24 <= 20)
    .map((p) => ({ point: p, val: getHourlyPointAqi(p, standard) }))
    .filter(
      (item): item is { point: OpenMeteoHourlyPoint; val: number } =>
        typeof item.val === 'number'
    );

  const fallbackDaytime = todayHours
    .filter((p) => p.hour24 >= 6 && p.hour24 <= 20)
    .map((p) => ({ point: p, val: getHourlyPointAqi(p, standard) }))
    .filter(
      (item): item is { point: OpenMeteoHourlyPoint; val: number } =>
        typeof item.val === 'number'
    );

  const pool =
    remainingDaytime.length >= 2 ? remainingDaytime : fallbackDaytime;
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

  const currentIsBetter =
    typeof currentAqi === 'number' &&
    nowHour >= 6 &&
    nowHour <= 20 &&
    currentAqi < roundedAvg - 3;

  let summaryText: string;
  if (isHighPollution) {
    summaryText = `Lowest-pollution window: ${startPoint.hourLabel} – ${endLabel} (avg ~${roundedAvg} ${unitLabel} · Keep windows closed & wear N95 outdoors)`;
  } else if (currentIsBetter) {
    summaryText = `Best air right now (next lowest window: ${startPoint.hourLabel} – ${endLabel})`;
  } else {
    summaryText = `${startPoint.hourLabel} – ${endLabel} (avg ~${roundedAvg} ${unitLabel})`;
  }

  return {
    startLabel: startPoint.hourLabel,
    endLabel,
    avgAqi: roundedAvg,
    isHighPollution,
    summaryText,
  };
}

/**
 * Single Source of Truth deterministic AQI policy engine.
 * Computes all health, mask, ventilation, and activity guidance before calling Gemini.
 */
export function computeDeterministicAqiPolicy(
  aqi: number | '-',
  standard: AqiStandard,
  profile: UserProfile,
  hourlyData: OpenMeteoHourlyPoint[] = []
): DeterministicAqiPolicy {
  const category = getAqiCategory(aqi, standard);
  const hasHealthCondition =
    profile.healthSensitivities.length > 0 &&
    !profile.healthSensitivities.includes(NONE_HEALTH_OPTION);
  const hasAsthma = profile.healthSensitivities.includes('Asthma');
  const hasHighRisk = profile.healthSensitivities.some(
    (s) =>
      s === 'Asthma' ||
      s === 'COPD / Chronic Bronchitis' ||
      s === 'Heart / Cardiovascular Condition' ||
      s === 'Pregnancy'
  );
  const hasPurifier = profile.hasAirPurifier === 'Yes';
  const bestWindow = getBestVentilationWindow(hourlyData, aqi, standard);

  if (aqi === '-' || Number.isNaN(aqi)) {
    return {
      aqi,
      standard,
      category,
      hasHealthCondition,
      hasAsthma,
      hasHighRisk,
      hasPurifier,
      outdoorSafe: true,
      maskRequired: false,
      maskGuidance: 'Optional',
      outdoorGuidance: 'Check local haze',
      ventilationRule: 'Normal ventilation',
      precautionGuidance: hasAsthma ? 'Keep inhaler handy' : 'Monitor symptoms',
      quickActions: [
        {
          id: 'outdoor',
          label: 'Outdoor Activity',
          value: 'Check local haze',
          tone: 'caution',
        },
        { id: 'mask', label: 'Mask', value: 'Optional', tone: 'caution' },
        { id: 'windows', label: 'Windows', value: 'Normal', tone: 'good' },
        {
          id: 'precaution',
          label: hasHighRisk ? 'Inhaler / Meds' : 'Precaution',
          value: hasAsthma ? 'Keep inhaler handy' : 'Monitor symptoms',
          tone: 'caution',
        },
      ],
      bestWindow,
    };
  }

  const moderateCap = standard === 'india_naqi' ? 100 : 100;
  const sensitiveCap = standard === 'india_naqi' ? 200 : 150;
  const unhealthyCap = standard === 'india_naqi' ? 300 : 200;

  if (aqi <= 50) {
    const precautionVal = hasAsthma
      ? 'Low risk — keep inhaler handy'
      : hasHealthCondition
        ? 'Generally low risk — watch for symptoms'
        : 'No restrictions';

    return {
      aqi,
      standard,
      category,
      hasHealthCondition,
      hasAsthma,
      hasHighRisk,
      hasPurifier,
      outdoorSafe: true,
      maskRequired: false,
      maskGuidance: 'Not needed',
      outdoorGuidance: hasHealthCondition
        ? 'Generally low risk — watch for symptoms'
        : 'Safe for all',
      ventilationRule: 'Keep open',
      precautionGuidance: precautionVal,
      quickActions: [
        {
          id: 'outdoor',
          label: 'Outdoor Activity',
          value: hasHealthCondition ? 'Generally low risk' : 'Safe for all',
          tone: 'good',
        },
        { id: 'mask', label: 'Mask', value: 'Not needed', tone: 'good' },
        { id: 'windows', label: 'Windows', value: 'Keep open', tone: 'good' },
        {
          id: 'precaution',
          label: hasHighRisk ? 'Inhaler / Meds' : 'Precaution',
          value: precautionVal,
          tone: 'good',
        },
      ],
      bestWindow,
    };
  }

  if (aqi <= moderateCap) {
    const precautionVal = hasAsthma
      ? 'Low risk — keep inhaler handy'
      : hasHealthCondition
        ? 'Watch for symptoms'
        : 'Avoid peak traffic';

    return {
      aqi,
      standard,
      category,
      hasHealthCondition,
      hasAsthma,
      hasHighRisk,
      hasPurifier,
      outdoorSafe: true,
      maskRequired: false,
      maskGuidance: 'Not required',
      outdoorGuidance: hasHealthCondition
        ? 'Generally low risk — watch for symptoms'
        : 'Generally safe',
      ventilationRule: 'Okay away from traffic',
      precautionGuidance: precautionVal,
      quickActions: [
        {
          id: 'outdoor',
          label: 'Outdoor Activity',
          value: hasHealthCondition ? 'Pace exertion' : 'Generally safe',
          tone: hasHealthCondition ? 'caution' : 'good',
        },
        { id: 'mask', label: 'Mask', value: 'Not required', tone: 'good' },
        {
          id: 'windows',
          label: 'Windows',
          value: 'Okay away from traffic',
          tone: 'good',
        },
        {
          id: 'precaution',
          label: hasHighRisk ? 'Inhaler / Meds' : 'Precaution',
          value: precautionVal,
          tone: hasHealthCondition ? 'caution' : 'good',
        },
      ],
      bestWindow,
    };
  }

  if (aqi <= sensitiveCap) {
    const precautionVal = hasAsthma
      ? 'Carry rescue inhaler'
      : 'Monitor irritation';

    return {
      aqi,
      standard,
      category,
      hasHealthCondition,
      hasAsthma,
      hasHighRisk,
      hasPurifier,
      outdoorSafe: !hasHealthCondition,
      maskRequired: false,
      maskGuidance: 'Optional on commutes',
      outdoorGuidance: hasHealthCondition
        ? 'Reduce prolonged time'
        : 'Take breaks',
      ventilationRule: 'Close during peak hours',
      precautionGuidance: precautionVal,
      quickActions: [
        {
          id: 'outdoor',
          label: 'Outdoor Activity',
          value: hasHealthCondition ? 'Reduce prolonged time' : 'Take breaks',
          tone: 'caution',
        },
        {
          id: 'mask',
          label: 'Mask',
          value: 'Optional on commutes',
          tone: 'caution',
        },
        {
          id: 'windows',
          label: 'Windows',
          value: 'Close during peak hours',
          tone: 'caution',
        },
        {
          id: 'precaution',
          label: hasHighRisk ? 'Inhaler / Meds' : 'Precaution',
          value: precautionVal,
          tone: 'caution',
        },
      ],
      bestWindow,
    };
  }

  if (aqi <= unhealthyCap) {
    return {
      aqi,
      standard,
      category,
      hasHealthCondition,
      hasAsthma,
      hasHighRisk,
      hasPurifier,
      outdoorSafe: false,
      maskRequired: true,
      maskGuidance: 'N95 / KN95 outdoors',
      outdoorGuidance: 'Limit exercise',
      ventilationRule: hasPurifier ? 'Keep closed + purify' : 'Keep closed',
      precautionGuidance: hasAsthma
        ? 'Keep inhaler ready'
        : 'Prefer indoor air',
      quickActions: [
        {
          id: 'outdoor',
          label: 'Outdoor Activity',
          value: 'Limit exercise',
          tone: 'alert',
        },
        {
          id: 'mask',
          label: 'Mask',
          value: 'N95 / KN95 outdoors',
          tone: 'alert',
        },
        {
          id: 'windows',
          label: 'Windows',
          value: hasPurifier ? 'Keep closed + purify' : 'Keep closed',
          tone: 'alert',
        },
        {
          id: 'precaution',
          label: hasHighRisk ? 'Inhaler / Meds' : 'Precaution',
          value: hasAsthma ? 'Keep inhaler ready' : 'Prefer indoor air',
          tone: 'alert',
        },
      ],
      bestWindow,
    };
  }

  return {
    aqi,
    standard,
    category,
    hasHealthCondition,
    hasAsthma,
    hasHighRisk,
    hasPurifier,
    outdoorSafe: false,
    maskRequired: true,
    maskGuidance: 'N95 required outside',
    outdoorGuidance: 'Stay indoors',
    ventilationRule: hasPurifier ? 'Keep sealed + purify' : 'Keep sealed',
    precautionGuidance: hasAsthma ? 'Keep inhaler ready' : 'Avoid all exertion',
    quickActions: [
      {
        id: 'outdoor',
        label: 'Outdoor Activity',
        value: 'Stay indoors',
        tone: 'alert',
      },
      {
        id: 'mask',
        label: 'Mask',
        value: 'N95 required outside',
        tone: 'alert',
      },
      {
        id: 'windows',
        label: 'Windows',
        value: hasPurifier ? 'Keep sealed + purify' : 'Keep sealed',
        tone: 'alert',
      },
      {
        id: 'precaution',
        label: hasHighRisk ? 'Inhaler / Meds' : 'Precaution',
        value: hasAsthma ? 'Keep inhaler ready' : 'Avoid all exertion',
        tone: 'alert',
      },
    ],
    bestWindow,
  };
}
