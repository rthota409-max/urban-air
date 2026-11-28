import type { BestOutdoorWindow } from '../types/aqi';
import type { UserProfile } from '../types/profile';

export type RoutineSwapId =
  'commute' | 'cleaning' | 'cooking' | 'exercise' | 'ventilation';

export type RoutineSwapsState = Record<RoutineSwapId, boolean>;

export interface RoutineSwapMeta {
  id: RoutineSwapId;
  title: string;
  fromLabel: string;
  toLabel: string;
  scopeNote: string;
  reducesCommunityEmissions: boolean;
}

export const ROUTINE_SWAP_OPTIONS: readonly RoutineSwapMeta[] = [
  {
    id: 'commute',
    title: 'Commute',
    fromLabel: 'Solo Petrol/Diesel Car',
    toLabel: 'Metro / Bus / 3-Family School Carpool',
    scopeNote: 'Reduces personal exposure + community CO₂ & PM2.5',
    reducesCommunityEmissions: true,
  },
  {
    id: 'cleaning',
    title: 'Floor Cleaning',
    fromLabel: 'Dry Sweeping (Jhadu)',
    toLabel: 'Damp Mopping (Pocha)',
    scopeNote: 'Reduces indoor dust PM2.5 + minor local dust',
    reducesCommunityEmissions: true,
  },
  {
    id: 'cooking',
    title: 'Cooking',
    fromLabel: 'Unvented Gas Stove',
    toLabel: 'Exhaust Fan (5 min pre-run) + Induction/Electric Swap',
    scopeNote: 'Reduces indoor cooking PM2.5 + community CO₂ & PM2.5',
    reducesCommunityEmissions: true,
  },
  {
    id: 'exercise',
    title: 'Exercise Timing',
    fromLabel: 'Peak Morning Smog',
    toLabel: 'Safe Afternoon Window / Indoor Workout',
    scopeNote: 'Personal inhaled PM2.5 reduction only',
    reducesCommunityEmissions: false,
  },
  {
    id: 'ventilation',
    title: 'Home Ventilation',
    fromLabel: 'Windows Sealed All Day',
    toLabel: 'Draft-Sealed Doors + Daily Safe Window Flush',
    scopeNote: 'Personal indoor CO₂/PM2.5 balance only',
    reducesCommunityEmissions: false,
  },
] as const;

const ROUTINE_SWAPS_STORAGE_KEY = 'urban_air.routine_swaps.v1';

export function getInitialRoutineSwaps(
  profile?: UserProfile | null
): RoutineSwapsState {
  try {
    const raw = window.localStorage.getItem(ROUTINE_SWAPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RoutineSwapsState>;
      return {
        commute: Boolean(parsed.commute),
        cleaning:
          parsed.cleaning !== undefined ? Boolean(parsed.cleaning) : true,
        cooking: Boolean(parsed.cooking),
        exercise: Boolean(parsed.exercise),
        ventilation: Boolean(parsed.ventilation),
      };
    }
  } catch {
    // Ignore storage errors
  }

  const commuteActive =
    profile?.commuteMode === 'Bus / Metro / Train' ||
    profile?.commuteMode === 'Walking / Cycling';

  return {
    commute: Boolean(commuteActive),
    cleaning: true,
    cooking: false,
    exercise: false,
    ventilation: false,
  };
}

export function saveRoutineSwaps(swaps: RoutineSwapsState): void {
  try {
    window.localStorage.setItem(
      ROUTINE_SWAPS_STORAGE_KEY,
      JSON.stringify(swaps)
    );
  } catch {
    // Ignore storage errors
  }
}

export function usAqiToPm25Ug(usAqi: number): number {
  if (!Number.isFinite(usAqi) || usAqi <= 0) return 5;
  if (usAqi <= 50) return (usAqi / 50) * 12.0;
  if (usAqi <= 100) return ((usAqi - 51) / 49) * (35.4 - 12.1) + 12.1;
  if (usAqi <= 150) return ((usAqi - 101) / 49) * (55.4 - 35.5) + 35.5;
  if (usAqi <= 200) return ((usAqi - 151) / 49) * (150.4 - 55.5) + 55.5;
  if (usAqi <= 300) return ((usAqi - 201) / 99) * (250.4 - 150.5) + 150.5;
  return ((usAqi - 301) / 199) * (500.4 - 250.5) + 250.5;
}

export interface PersonalImpactMetrics {
  ambientPm25Ug: number;
  beforeUgPerDay: number;
  afterUgPerDay: number;
  savedUgPerDay: number;
  reductionPercent: number;
  cigarettesAvoided90d: number;
}

export interface CommunityImpactMetrics {
  families: number;
  co2AvoidedKg: number;
  pm25PreventedKg: number;
  carsRemoved: number;
  hasEmissionSwaps: boolean;
}

const DAILY_BREATHING_M3 = 15;
const UNMITIGATED_INDOOR_SPIKE_UG = 28;
const BERKELEY_EARTH_UG_PER_CIG = 330; // 22 µg/m³ * 15 m³/day

export function calculatePersonalImpact(
  ambientPm25Ug: number,
  swaps: RoutineSwapsState,
  hasPurifier: boolean
): PersonalImpactMetrics {
  const safeAmbient = Math.max(4, ambientPm25Ug);

  const baselineAmbientUg = DAILY_BREATHING_M3 * safeAmbient;
  const baselineIndoorUg = DAILY_BREATHING_M3 * UNMITIGATED_INDOOR_SPIKE_UG;
  const beforeUgPerDay = Math.round(baselineAmbientUg + baselineIndoorUg);

  let ambientFactor = 1.0;
  if (swaps.commute) ambientFactor -= 0.14;
  if (swaps.exercise) ambientFactor -= 0.15;
  if (swaps.ventilation) ambientFactor -= 0.1;

  let indoorFactor = 1.0;
  if (swaps.cooking) indoorFactor -= 0.55;
  if (swaps.cleaning) indoorFactor -= 0.35;
  indoorFactor = Math.max(0.1, indoorFactor);

  let afterIndoorUg = baselineIndoorUg * indoorFactor;
  if (hasPurifier) {
    afterIndoorUg *= 0.62;
  }

  const afterUgPerDay = Math.max(
    Math.round(baselineAmbientUg * ambientFactor + afterIndoorUg),
    15
  );
  const savedUgPerDay = Math.max(0, beforeUgPerDay - afterUgPerDay);
  const reductionPercent =
    beforeUgPerDay > 0 ? Math.round((savedUgPerDay / beforeUgPerDay) * 100) : 0;

  const rawCigs = (savedUgPerDay * 90) / BERKELEY_EARTH_UG_PER_CIG;
  const cigarettesAvoided90d =
    rawCigs >= 10 ? Math.round(rawCigs) : Math.round(rawCigs * 10) / 10;

  return {
    ambientPm25Ug: Math.round(safeAmbient * 10) / 10,
    beforeUgPerDay,
    afterUgPerDay,
    savedUgPerDay,
    reductionPercent,
    cigarettesAvoided90d,
  };
}

export function calculateCommunityImpact(
  families: number,
  swaps: RoutineSwapsState
): CommunityImpactMetrics {
  const hasEmissionSwaps = swaps.commute || swaps.cooking || swaps.cleaning;
  if (!hasEmissionSwaps) {
    return {
      families,
      co2AvoidedKg: 0,
      pm25PreventedKg: 0,
      carsRemoved: 0,
      hasEmissionSwaps: false,
    };
  }

  // Calibrated for 120 families over 90 winter days:
  // Commute + Cooking = 22,800 kg CO2, 2.88 kg PM2.5, ~20 diesel cars removed
  let co2PerFamily = 0;
  let pm25PerFamilyKg = 0;

  if (swaps.commute) {
    co2PerFamily += 125;
    pm25PerFamilyKg += 0.016;
  }
  if (swaps.cooking) {
    co2PerFamily += 65;
    pm25PerFamilyKg += 0.008;
  }
  if (swaps.cleaning) {
    pm25PerFamilyKg += 0.0025;
  }

  const co2AvoidedKg = Math.round(families * co2PerFamily);
  const pm25PreventedKg = Math.round(families * pm25PerFamilyKg * 100) / 100;
  const carsRemoved = Math.round(co2AvoidedKg / 1150);

  return {
    families,
    co2AvoidedKg,
    pm25PreventedKg,
    carsRemoved,
    hasEmissionSwaps: true,
  };
}

export type HomeAuditSourceId =
  'gas_tadka' | 'drafty_door' | 'dry_broom' | 'incense_coils';

export interface HomeAuditHack {
  id: HomeAuditSourceId;
  label: string;
  reductionBadge: string;
  hackTitle: string;
  hackDetail: string;
}

export const HOME_AUDIT_HACKS: readonly HomeAuditHack[] = [
  {
    id: 'gas_tadka',
    label: 'Gas Stove / Tadka Smoke',
    reductionBadge: '45–60% indoor PM2.5 cut',
    hackTitle: '5-minute pre-run exhaust + lid-covered tadka',
    hackDetail:
      'Switch on your kitchen exhaust 5 minutes before lighting the burner, keep a lid tilted over frying pans, and crack a nearby window to create cross-draft extraction.',
  },
  {
    id: 'drafty_door',
    label: 'Drafty Balcony or Main Door',
    reductionBadge: '25–35% infiltration cut',
    hackTitle: 'Rolled damp towel / ₹150 foam weather-strip seal',
    hackDetail:
      'Press a rolled towel or adhesive EPDM foam strip along the bottom gap of your balcony and main entrance door to stop outdoor smog from seeping in overnight.',
  },
  {
    id: 'dry_broom',
    label: 'Dry Broom (Jhadu) Sweeping',
    reductionBadge: '35–50% resuspended dust cut',
    hackTitle: 'Switch morning jhadu to damp pocha mopping',
    hackDetail:
      'Dry sweeping lifts settled PM2.5 and allergens back into breathing height for 2–3 hours. Use a damp microfiber mop or wet cloth wipe instead.',
  },
  {
    id: 'incense_coils',
    label: 'Incense / Dhoop / Mosquito Coils',
    reductionBadge: '60–80% peak spike avoided',
    hackTitle: 'Move smoke indoors out · use electric liquidator/racquet',
    hackDetail:
      'One mosquito coil or dhoop stick in a closed room can spike PM2.5 above 300 µg/m³. Burn agarbatti only on an open balcony and switch to electric vaporizers or nets indoors.',
  },
] as const;

export interface SmartVentilationGuide {
  title: string;
  detail: string;
  isHighPollution: boolean;
}

/** Builds a concise, AQI-aware ventilation recommendation from today's best outdoor window. */
export function buildSmartVentilationGuidance(
  bestWindow: BestOutdoorWindow | null
): SmartVentilationGuide {
  if (!bestWindow) {
    return {
      title: '15–20 minute midday cross-ventilation flush',
      detail:
        'Open two opposite windows briefly in the afternoon when traffic is lighter to clear trapped indoor CO₂.',
      isHighPollution: false,
    };
  }

  if (bestWindow.isHighPollution) {
    return {
      title: 'Brief 5–10 minute midday crack-vent or exhaust-only flush',
      detail: `Outdoor air remains polluted even during the lowest window (${bestWindow.startLabel} – ${bestWindow.endLabel}, avg ~${bestWindow.avgAqi}). Keep doors sealed and run kitchen/bath exhaust briefly instead of wide-open windows.`,
      isHighPollution: true,
    };
  }

  return {
    title: `20-minute safe window flush (${bestWindow.startLabel} – ${bestWindow.endLabel})`,
    detail: `Open opposite windows for 20 minutes during today's cleanest window — ${bestWindow.startLabel} to ${bestWindow.endLabel}, avg ~${bestWindow.avgAqi} — to lower trapped indoor CO₂ fatigue without raising indoor PM2.5.`,
    isHighPollution: false,
  };
}
