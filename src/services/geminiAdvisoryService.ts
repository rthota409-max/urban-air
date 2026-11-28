import { NONE_HEALTH_OPTION } from '../constants/onboardingOptions';
import type { AqiStandard, BestOutdoorWindow, WaqiData } from '../types/aqi';
import type { UserProfile } from '../types/profile';
import {
  formatPollutantName,
  getAqiCategory,
  STRICT_AQI_RULES_TEXT,
} from '../utils/aqiAdvisory';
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
  const category = getAqiCategory(data.aqi, standard);
  const standardLabel = standard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI';
  const pollutants = ['pm25', 'pm10', 'o3', 'no2', 'so2', 'co']
    .filter((k) => data.iaqi[k] !== undefined)
    .map((k) => `${formatPollutantName(k)}: ${data.iaqi[k]!.v}`)
    .join(', ');

  const weather = [
    data.iaqi.t !== undefined ? `Temperature: ${data.iaqi.t.v}°C` : null,
    data.iaqi.h !== undefined ? `Humidity: ${data.iaqi.h.v}%` : null,
    data.iaqi.w !== undefined ? `Wind: ${data.iaqi.w.v} m/s` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const sensitivities =
    profile.healthSensitivities.includes(NONE_HEALTH_OPTION)
      ? 'None reported'
      : profile.healthSensitivities.join(', ');

  const household =
    profile.profession === 'Student'
      ? `Student (Outdoor sports/activities: ${profile.outdoorSports ?? 'Not specified'})`
      : profile.maritalStatus === 'Married'
        ? `Married, Has children: ${profile.hasChildren ?? 'Not specified'}`
        : profile.maritalStatus ?? 'Not specified';

  const commuteLine = profile.commuteMode ?? 'Not specified';
  const purifierLine = profile.hasAirPurifier ?? 'Not specified';

  const bestWindowLine = bestWindow
    ? `Computed Best Outdoor Window Today (from Open-Meteo hourly forecast): ${bestWindow.summaryText}`
    : 'Computed Best Outdoor Window Today: Not available (use general daytime guidance).';

  return `You are a calm, trustworthy air quality health advisor for the "Urban Air" app.
Provide concise, practical, personalized health and daily-activity suggestions strictly matching the rules, live air quality, hourly best window, and user profile below. Do not use emojis or markdown formatting.

${STRICT_AQI_RULES_TEXT}

Live Air Quality:
- Location: ${data.city.name}
- Scale: ${standardLabel}
- Current AQI: ${data.aqi} (${category.label})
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
    "Actionable tip 3 regarding ventilation, mask (strictly obeying AQI rules above), or outdoor activity"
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
  const displayAqi = typeof data.aqi === 'number' ? data.aqi : 50;
  const category = getAqiCategory(displayAqi, standard);
  const hasSensitive =
    profile.healthSensitivities.length > 0 &&
    !profile.healthSensitivities.includes(NONE_HEALTH_OPTION);
  const firstName = profile.fullName.trim().split(/\s+/)[0] || profile.fullName;

  let headline = `${firstName}, air quality is ${category.label} (${displayAqi}) for your ${profile.profession.toLowerCase()} routine.`;
  const recommendations: string[] = [];

  if (displayAqi <= 50) {
    recommendations.push(
      `Safe for all outdoor activities and your ${profile.commuteMode ?? profile.profession} schedule today.`
    );
    recommendations.push(
      hasSensitive
        ? `Even with ${profile.healthSensitivities[0]}, no special air-quality restrictions or mask are needed.`
        : 'Normal outdoor exercise and natural home ventilation are safe.'
    );
    recommendations.push('No mask needed; keep windows open for fresh airflow.');
  } else if (displayAqi <= 100) {
    recommendations.push(
      `Generally safe for your ${profile.profession.toLowerCase()} routine; pace intense outdoor exertion near heavy traffic.`
    );
    recommendations.push(
      hasSensitive
        ? `With ${profile.healthSensitivities[0]}, keep rescue medication handy and avoid peak-traffic corridors.`
        : 'Standard outdoor plans are fine; stay hydrated during commutes.'
    );
    recommendations.push('No N95 mask needed at this level; ventilate away from busy roads.');
  } else if (displayAqi <= 150) {
    recommendations.push(
      `Reduce prolonged outdoor exertion for your ${profile.profession.toLowerCase()} routine.`
    );
    recommendations.push(
      hasSensitive
        ? `Because of ${profile.healthSensitivities[0]}, carry rescue medication and limit outdoor time.`
        : 'Consider shifting strenuous outdoor workouts indoors today.'
    );
    recommendations.push(
      'A well-fitting mask is optional during long commutes; close windows during peak traffic.'
    );
  } else {
    headline = `${firstName}, air quality is ${category.label} (${displayAqi})—limit outdoor exposure today.`;
    recommendations.push(
      `Avoid prolonged outdoor activity during your ${profile.profession.toLowerCase()} routine${
        profile.maritalStatus === 'Married' && profile.hasChildren === 'Yes'
          ? ' and keep children indoors'
          : ''
      }.`
    );
    recommendations.push(
      hasSensitive
        ? `With ${profile.healthSensitivities[0]}, keep rescue medication accessible and stay indoors.`
        : 'Keep indoor air clean and avoid outdoor exercise.'
    );
    recommendations.push(
      profile.hasAirPurifier === 'Yes'
        ? 'Wear a well-fitting N95/KN95 mask outdoors, keep windows closed, and run your air purifier.'
        : 'Wear a well-fitting N95/KN95 mask outdoors and keep windows closed.'
    );
  }

  return {
    cacheKey: buildAdvisoryCacheKey(profile, displayAqi, standard),
    aqi: displayAqi,
    aqiBucket: getAqiBucket(displayAqi),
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
