import { NONE_HEALTH_OPTION } from '../constants/onboardingOptions';
import type { AqiStandard, BestOutdoorWindow, WaqiData } from '../types/aqi';
import type { UserProfile } from '../types/profile';
import { formatPollutantName, getDisplayAqi } from '../utils/aqiAdvisory';
import { computeDeterministicAqiPolicy } from '../utils/aqiPolicy';
import { callGeminiWithFallback } from './geminiClient';

const SESSION_CACHE_PREFIX = 'urban_air.ai_advisory.v2.';
export const AQI_REFRESH_DELTA = 5;

export interface AiAdvisoryContent {
  headline: string;
  recommendations: string[];
  bestTimeNote: string;
}

export interface CachedAiAdvisory {
  cacheKey: string;
  aqi: number;
  aqiBucket: number;
  aqiStandard: AqiStandard;
  profileHash: string;
  city: string;
  generatedAt: string;
  advisory: AiAdvisoryContent;
}

let inFlightAdvisoryPromise: Promise<CachedAiAdvisory> | null = null;
let inFlightAdvisoryKey: string | null = null;

export function computeProfileHash(profile: UserProfile): string {
  const raw = JSON.stringify({
    name: profile.fullName,
    age: profile.age,
    profession: profile.profession,
    maritalStatus: profile.maritalStatus,
    hasChildren: profile.hasChildren,
    commuteMode: profile.commuteMode ?? null,
    outdoorSports: profile.outdoorSports ?? null,
    hasAirPurifier: profile.hasAirPurifier ?? null,
    health: [...profile.healthSensitivities].sort(),
    updatedAt: profile.updatedAt,
  });
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 31 + raw.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

export function getAqiBucket(aqi: number): number {
  return Math.floor(aqi / AQI_REFRESH_DELTA);
}

export function buildAdvisoryCacheKey(
  profile: UserProfile,
  aqi: number,
  standard: AqiStandard
): string {
  const profileHash = computeProfileHash(profile);
  const aqiBucket = getAqiBucket(aqi);
  return `${profileHash}_${aqiBucket}_${standard}`;
}

export function getCachedAiAdvisory(
  profile: UserProfile,
  aqi: number | '-',
  standard: AqiStandard
): CachedAiAdvisory | null {
  if (typeof aqi !== 'number') return null;
  try {
    const key = buildAdvisoryCacheKey(profile, aqi, standard);
    const raw = window.sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedAiAdvisory;
    if (Math.abs(aqi - parsed.aqi) >= AQI_REFRESH_DELTA) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveCachedAiAdvisory(entry: CachedAiAdvisory): void {
  try {
    window.sessionStorage.setItem(
      `${SESSION_CACHE_PREFIX}${entry.cacheKey}`,
      JSON.stringify(entry)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function buildPrompt(
  data: WaqiData,
  profile: UserProfile,
  standard: AqiStandard,
  bestWindow: BestOutdoorWindow | null
): string {
  const displayAqi = getDisplayAqi(data.aqi, standard);
  const policy = computeDeterministicAqiPolicy(displayAqi, standard, profile);
  const category = policy.category;
  const standardLabel = standard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI';
  const pollutants = ['pm25', 'pm10', 'o3', 'no2', 'so2', 'co']
    .filter((k) => data.iaqi[k] !== undefined)
    .map((k) => `${formatPollutantName(k)}: ${data.iaqi[k]!.v}`)
    .join(', ');

  const weather = [
    data.iaqi.t !== undefined ? `Temperature: ${data.iaqi.t.v}°C` : null,
    data.iaqi.h !== undefined ? `Humidity: ${data.iaqi.h.v}%` : null,
    data.iaqi.w !== undefined
      ? `Wind: ${(Math.round(data.iaqi.w.v * 3.6 * 10) / 10).toFixed(1)} km/h`
      : null,
  ]
    .filter(Boolean)
    .join(', ');

  const sensitivities = profile.healthSensitivities.includes(NONE_HEALTH_OPTION)
    ? 'None reported'
    : profile.healthSensitivities.join(', ');

  const household =
    profile.profession === 'Student'
      ? `Student (Outdoor sports/activities: ${profile.outdoorSports ?? 'Not specified'})`
      : profile.maritalStatus === 'Married'
        ? `Married, Has children: ${profile.hasChildren ?? 'Not specified'}`
        : (profile.maritalStatus ?? 'Not specified');

  const commuteLine = profile.commuteMode ?? 'Not specified';
  const purifierLine = profile.hasAirPurifier ?? 'Not specified';

  const bestWindowLine = bestWindow
    ? `Computed Best Outdoor Window Today: ${bestWindow.summaryText}`
    : 'Computed Best Outdoor Window Today: Not available.';

  return `You are a calm, trustworthy air quality health advisor for the "Urban Air" app.
Phrase the deterministic policy below into concise, natural suggestions. Do NOT invent conflicting mask, outdoor, or ventilation rules, and NEVER use absolutes like "completely safe" or "No restrictions" when the user has health conditions. Do not use emojis or markdown formatting.

DETERMINISTIC POLICY (MUST OBEY):
- Outdoor Guidance: ${policy.outdoorGuidance}
- Mask Guidance: ${policy.maskGuidance}
- Ventilation Rule: ${policy.ventilationRule}
- Precaution Guidance: ${policy.precautionGuidance}

Live Air Quality:
- Location: ${data.city.name}
- Scale: ${standardLabel}
- Current AQI: ${displayAqi} (${category.label})
- Dominant Pollutant: ${formatPollutantName(data.dominentpol)}
- Pollutants: ${pollutants || 'Not detailed'}
- Weather: ${weather || 'Not detailed'}
- ${bestWindowLine}

User Profile:
- Name: ${profile.fullName}
- Age: ${profile.age}
- Daily Routine / Profession: ${profile.profession}
- Commute Mode: ${commuteLine}
- Household / Activity: ${household}
- Home Air Purifier: ${purifierLine}
- Health Sensitivities: ${sensitivities}

Return strictly valid JSON with this exact schema:
{
  "headline": "One clear, personalized summary sentence (max 18 words) reflecting their current profession/routine.",
  "recommendations": [
    "Actionable tip 1 tailored to their routine (${profile.profession}) and current AQI",
    "Actionable tip 2 tailored to their health sensitivities, age, or household (mention children only if Has children is Yes)",
    "Actionable tip 3 regarding ventilation, mask (strictly obeying policy above), or outdoor activity"
  ],
  "bestTimeNote": "Reference the computed best outdoor window if available, otherwise give 1 short timing note."
}`;
}

export async function generateAiAdvisory(
  data: WaqiData,
  profile: UserProfile,
  standard: AqiStandard,
  bestWindow: BestOutdoorWindow | null,
  signal?: AbortSignal
): Promise<CachedAiAdvisory> {
  if (typeof data.aqi !== 'number') {
    throw new Error('Numeric AQI is required to generate AI suggestions.');
  }

  const cacheKey = buildAdvisoryCacheKey(profile, data.aqi, standard);
  const dedupKey = `${cacheKey}|${data.city.name}`;
  if (inFlightAdvisoryPromise && inFlightAdvisoryKey === dedupKey) {
    return inFlightAdvisoryPromise;
  }

  const run = async (): Promise<CachedAiAdvisory> => {
    const rawText = await callGeminiWithFallback(
      {
        contents: [
          {
            role: 'user',
            parts: [{ text: buildPrompt(data, profile, standard, bestWindow) }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.35,
          maxOutputTokens: 1024,
        },
      },
      signal
    );

    const parsed = JSON.parse(rawText) as Partial<AiAdvisoryContent>;
    if (
      typeof parsed.headline !== 'string' ||
      !Array.isArray(parsed.recommendations) ||
      parsed.recommendations.length === 0
    ) {
      throw new Error('Unexpected response format from AI service.');
    }

    const entry: CachedAiAdvisory = {
      cacheKey,
      aqi: data.aqi as number,
      aqiBucket: getAqiBucket(data.aqi as number),
      aqiStandard: standard,
      profileHash: computeProfileHash(profile),
      city: data.city.name,
      generatedAt: new Date().toISOString(),
      advisory: {
        headline: parsed.headline,
        recommendations: parsed.recommendations.slice(0, 3),
        bestTimeNote:
          typeof parsed.bestTimeNote === 'string'
            ? parsed.bestTimeNote
            : bestWindow
              ? `Best outdoor window today: ${bestWindow.summaryText}.`
              : 'Monitor local AQI before extended outdoor activity.',
      },
    };

    saveCachedAiAdvisory(entry);
    return entry;
  };

  inFlightAdvisoryKey = dedupKey;
  inFlightAdvisoryPromise = run().finally(() => {
    inFlightAdvisoryPromise = null;
    inFlightAdvisoryKey = null;
  });

  return inFlightAdvisoryPromise;
}

export function buildDeterministicFallbackAdvisory(
  data: WaqiData,
  profile: UserProfile,
  standard: AqiStandard,
  bestWindow: BestOutdoorWindow | null
): CachedAiAdvisory {
  const numericRaw = typeof data.aqi === 'number' ? data.aqi : 50;
  const displayAqi = getDisplayAqi(numericRaw, standard);
  const numericDisplay = typeof displayAqi === 'number' ? displayAqi : 50;
  const policy = computeDeterministicAqiPolicy(
    numericDisplay,
    standard,
    profile
  );
  const firstName = profile.fullName.trim().split(/\s+/)[0] || profile.fullName;

  const headline = `${firstName}, air quality is ${policy.category.label} (${numericDisplay}) — ${policy.outdoorGuidance.toLowerCase()}.`;
  const recommendations = [
    `${policy.outdoorGuidance} during your ${profile.commuteMode ?? profile.profession} routine.`,
    `${policy.precautionGuidance}${
      policy.hasHealthCondition ? ` (${profile.healthSensitivities[0]})` : ''
    }.`,
    `Mask: ${policy.maskGuidance}. Windows: ${policy.ventilationRule}.`,
  ];

  return {
    cacheKey: buildAdvisoryCacheKey(profile, numericRaw, standard),
    aqi: numericRaw,
    aqiBucket: getAqiBucket(numericRaw),
    aqiStandard: standard,
    profileHash: computeProfileHash(profile),
    city: data.city.name,
    generatedAt: new Date().toISOString(),
    advisory: {
      headline,
      recommendations,
      bestTimeNote: bestWindow
        ? bestWindow.summaryText
        : 'Monitor local AQI before extended outdoor activity.',
    },
  };
}
