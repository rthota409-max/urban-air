import { NONE_HEALTH_OPTION } from '../constants/onboardingOptions';
import type { AqiStandard, BestOutdoorWindow, WaqiData } from '../types/aqi';
import type { UserProfile } from '../types/profile';
import { getAqiCategory, getDisplayAqi } from '../utils/aqiAdvisory';
import {
  ROUTINE_SWAP_OPTIONS,
  type CommunityImpactMetrics,
  type PersonalImpactMetrics,
  type RoutineSwapsState,
} from '../utils/routineImpact';
import { callGeminiWithFallback } from './geminiClient';

export type BriefLanguage =
  | 'English'
  | 'Hindi'
  | 'Hinglish'
  | 'Telugu'
  | 'Tamil';

export const BRIEF_LANGUAGE_OPTIONS: readonly {
  id: BriefLanguage;
  label: string;
  bcp47Prefixes: string[];
  isNonLatin: boolean;
}[] = [
  { id: 'English', label: 'English', bcp47Prefixes: ['en-IN', 'en'], isNonLatin: false },
  { id: 'Hindi', label: 'Hindi', bcp47Prefixes: ['hi-IN', 'hi'], isNonLatin: true },
  { id: 'Hinglish', label: 'Hinglish', bcp47Prefixes: ['en-IN', 'en'], isNonLatin: false },
  { id: 'Telugu', label: 'Telugu', bcp47Prefixes: ['te-IN', 'te'], isNonLatin: true },
  { id: 'Tamil', label: 'Tamil', bcp47Prefixes: ['ta-IN', 'ta'], isNonLatin: true },
] as const;

export async function generateDirectImpactExplanation(params: {
  aqiData: WaqiData;
  profile: UserProfile;
  standard: AqiStandard;
  swaps: RoutineSwapsState;
  personal: PersonalImpactMetrics;
  community: CommunityImpactMetrics;
}): Promise<string[]> {
  const { aqiData, profile, standard, swaps, personal, community } = params;
  const displayAqi = getDisplayAqi(aqiData.aqi, standard);
  const category = getAqiCategory(displayAqi, standard);
  const standardLabel = standard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI';

  const activeSwaps = ROUTINE_SWAP_OPTIONS.filter((s) => swaps[s.id]).map(
    (s) => `${s.title}: ${s.toLabel}`
  );

  const sensitivities =
    profile.healthSensitivities.includes(NONE_HEALTH_OPTION)
      ? 'None reported'
      : profile.healthSensitivities.join(', ');

  const prompt = `You are a concise environmental health analyst for Urban Air.
Write exactly 3 crisp bullet points explaining the direct causal impact of the user's active routine choices below.
Tie their EXACT active swaps, ${community.families} apartment families, and ${aqiData.city.name} (${displayAqi} ${standardLabel}, ${category.label}) to lung health and neighborhood emissions.
Do not use emojis or markdown headings. Keep each bullet to 1-2 sentences.

Active Swaps: ${activeSwaps.length > 0 ? activeSwaps.join('; ') : 'None selected yet'}
Personal Inhaled PM2.5: ${personal.beforeUgPerDay} -> ${personal.afterUgPerDay} µg/day (${personal.reductionPercent}% reduction, ${personal.cigarettesAvoided90d} cigarettes avoided over 90 days)
Community (${community.families} families, 90 days): ${community.co2AvoidedKg} kg CO₂ avoided, ${community.pm25PreventedKg} kg PM2.5 prevented, ${community.carsRemoved} diesel cars removed
User Health Profile: ${profile.profession}, sensitivities: ${sensitivities}

Return strictly valid JSON:
{
  "bullets": ["Bullet 1", "Bullet 2", "Bullet 3"]
}`;

  const raw = await callGeminiWithFallback({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.35,
      maxOutputTokens: 600,
    },
  });

  const parsed = JSON.parse(raw) as { bullets?: string[] };
  if (!Array.isArray(parsed.bullets) || parsed.bullets.length === 0) {
    throw new Error('Unexpected response format.');
  }
  return parsed.bullets.slice(0, 3);
}

export function sanitizeWhatsAppText(raw: string): string {
  return raw.replace(/\*\*(.*?)\*\*/g, '*$1*').trim();
}

export async function generateFamilyCommunityBrief(params: {
  aqiData: WaqiData;
  profile: UserProfile;
  standard: AqiStandard;
  language: BriefLanguage;
  bestWindow: BestOutdoorWindow | null;
  swaps: RoutineSwapsState;
}): Promise<string> {
  const { aqiData, profile, standard, language, bestWindow, swaps } = params;
  const displayAqi = getDisplayAqi(aqiData.aqi, standard);
  const category = getAqiCategory(displayAqi, standard);
  const standardLabel = standard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI';

  const activeSwaps = ROUTINE_SWAP_OPTIONS.filter((s) => swaps[s.id]).map(
    (s) => s.toLabel
  );

  const languageRule =
    language === 'Hinglish'
      ? 'Write in conversational Hinglish using Roman script ONLY (never use Devanagari script).'
      : language === 'Hindi'
        ? 'Write in natural, clear Hindi using Devanagari script.'
        : `Write in natural, clear ${language}.`;

  const lowAqiRule =
    typeof aqiData.aqi === 'number' && aqiData.aqi <= 100
      ? 'Current AQI is low/acceptable: give calm normal-day advice. NEVER tell users to stay indoors or wear N95 masks at this AQI.'
      : 'Current AQI is elevated/unhealthy: give practical protective advice (masks/indoor time) appropriate for this AQI.';

  const household =
    profile.profession === 'Student'
      ? `Student (outdoor sports: ${profile.outdoorSports ?? 'No'})`
      : profile.maritalStatus === 'Married'
        ? `Family household (children: ${profile.hasChildren ?? 'No'})`
        : 'Household commuter';

  const prompt = `Create a concise, WhatsApp-ready Family & Apartment/RWA Air Quality Brief for ${aqiData.city.name}.
${languageRule}
${lowAqiRule}

Formatting rules:
- Use single asterisks *bold* ONLY (never **double asterisks**).
- Include 3-4 short, scannable lines with clean UTF-8 emojis suitable for a family WhatsApp group.
- Mention:
  1. City (${aqiData.city.name}) & Live AQI (${displayAqi} ${standardLabel} - ${category.label})
  2. Tailored note for ${household} & ${profile.healthSensitivities.join(', ')}
  3. Safe window: ${bestWindow ? bestWindow.summaryText : 'Midday when traffic is lighter'}
  4. Top action: ${activeSwaps[0] || 'Damp mopping (pocha) & kitchen exhaust pre-run'}`;

  const raw = await callGeminiWithFallback({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 700,
    },
  });

  return sanitizeWhatsAppText(raw);
}
