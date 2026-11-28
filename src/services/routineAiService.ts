import { NONE_HEALTH_OPTION } from '../constants/onboardingOptions';
import type { AqiStandard, BestOutdoorWindow, WaqiData } from '../types/aqi';
import type { UserProfile } from '../types/profile';
import { getDisplayAqi } from '../utils/aqiAdvisory';
import { computeDeterministicAqiPolicy } from '../utils/aqiPolicy';
import {
  ROUTINE_SWAP_OPTIONS,
  type CommunityImpactMetrics,
  type PersonalImpactMetrics,
  type RoutineSwapsState,
} from '../utils/routineImpact';
import { callGeminiWithFallback } from './geminiClient';

export type BriefLanguage =
  'English' | 'Hindi' | 'Hinglish' | 'Kannada' | 'Telugu' | 'Tamil';

export const BRIEF_LANGUAGE_OPTIONS: readonly {
  id: BriefLanguage;
  label: string;
  bcp47Prefixes: string[];
  isNonLatin: boolean;
}[] = [
  {
    id: 'English',
    label: 'English',
    bcp47Prefixes: ['en-IN', 'en'],
    isNonLatin: false,
  },
  {
    id: 'Hindi',
    label: 'Hindi',
    bcp47Prefixes: ['hi-IN', 'hi'],
    isNonLatin: true,
  },
  {
    id: 'Hinglish',
    label: 'Hinglish',
    bcp47Prefixes: ['en-IN', 'en'],
    isNonLatin: false,
  },
  {
    id: 'Kannada',
    label: 'Kannada',
    bcp47Prefixes: ['kn-IN', 'kn'],
    isNonLatin: true,
  },
  {
    id: 'Telugu',
    label: 'Telugu',
    bcp47Prefixes: ['te-IN', 'te'],
    isNonLatin: true,
  },
  {
    id: 'Tamil',
    label: 'Tamil',
    bcp47Prefixes: ['ta-IN', 'ta'],
    isNonLatin: true,
  },
] as const;

export function buildDeterministicImpactBullets(params: {
  aqiData: WaqiData;
  profile: UserProfile;
  standard: AqiStandard;
  swaps: RoutineSwapsState;
  personal: PersonalImpactMetrics;
  community: CommunityImpactMetrics;
}): string[] {
  const { aqiData, profile, standard, swaps, personal, community } = params;
  const displayAqi = getDisplayAqi(aqiData.aqi, standard);
  const policy = computeDeterministicAqiPolicy(displayAqi, standard, profile);
  const activeSwaps = ROUTINE_SWAP_OPTIONS.filter((s) => swaps[s.id]).map(
    (s) => s.title
  );

  return [
    `In ${aqiData.city.name} (${displayAqi} ${policy.category.label}), your active choices (${
      activeSwaps.length > 0 ? activeSwaps.join(', ') : 'baseline routine'
    }) cut daily inhaled PM2.5 from ${personal.beforeUgPerDay} to ${personal.afterUgPerDay} µg/day (${personal.reductionPercent}% reduction).`,
    `Over a 90-day season, that saves roughly ${personal.cigarettesAvoided90d} cigarette-equivalents of fine particle exposure${
      policy.hasHealthCondition
        ? ` — helping protect against ${profile.healthSensitivities[0].toLowerCase()} flare-ups`
        : ''
    }.`,
    community.hasEmissionSwaps
      ? `Scaled across ${community.families} apartment families, those emission swaps prevent ${community.co2AvoidedKg.toLocaleString()} kg CO₂ and ${community.pm25PreventedKg} kg fine PM2.5 (${community.carsRemoved} diesel cars removed).`
      : `Enable Commute, Cooking, or Floor Cleaning swaps to unlock ${community.families}-family neighborhood CO₂ and PM2.5 reductions.`,
  ];
}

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
  const policy = computeDeterministicAqiPolicy(displayAqi, standard, profile);
  const standardLabel = standard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI';

  const activeSwaps = ROUTINE_SWAP_OPTIONS.filter((s) => swaps[s.id]).map(
    (s) => `${s.title}: ${s.toLabel}`
  );

  const sensitivities = profile.healthSensitivities.includes(NONE_HEALTH_OPTION)
    ? 'None reported'
    : profile.healthSensitivities.join(', ');

  const prompt = `You are a concise environmental health analyst for Urban Air.
Write exactly 3 crisp bullet points explaining the direct causal impact of the user's active routine choices below.
Tie their EXACT active swaps, ${community.families} apartment families, and ${aqiData.city.name} (${displayAqi} ${standardLabel}, ${policy.category.label}) to lung health and neighborhood emissions.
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
  return raw
    .replace(/\*\*(.*?)\*\*/g, '*$1*')
    .replace(/•\s*([^*\n:]+):?\*/g, '• *$1:*')
    .replace(/\+(\d+)\b/g, '$1')
    .trim();
}

export function buildDeterministicBriefFallback(params: {
  aqiData: WaqiData;
  profile: UserProfile;
  standard: AqiStandard;
  language: BriefLanguage;
  bestWindow: BestOutdoorWindow | null;
  swaps: RoutineSwapsState;
}): string {
  const { aqiData, profile, standard, language, bestWindow, swaps } = params;
  const displayAqi = getDisplayAqi(aqiData.aqi, standard);
  const policy = computeDeterministicAqiPolicy(displayAqi, standard, profile);
  const city = aqiData.city.name.split(',')[0]?.trim() || aqiData.city.name;
  const activeSwap =
    ROUTINE_SWAP_OPTIONS.find((s) => swaps[s.id])?.toLabel ||
    'Damp mopping (Pocha) & kitchen exhaust pre-run';
  const windowText = bestWindow
    ? bestWindow.summaryText
    : policy.ventilationRule;

  switch (language) {
    case 'Hinglish':
      return sanitizeWhatsAppText(
        `🌿 *${city} Air Quality Update*\n` +
          `• *Live AQI:* ${displayAqi} (${policy.category.label})\n` +
          `• *Advisory:* ${
            policy.outdoorSafe
              ? 'Outdoor walk aur daily routine ke liye theek din hai. ' +
                policy.precautionGuidance
              : 'Bahar exposure kam rakhein. Mask: ' + policy.maskGuidance
          }\n` +
          `• *Best Window:* ${windowText}\n` +
          `• *Aaj ka Action:* ${activeSwap}`
      );
    case 'Hindi':
      return sanitizeWhatsAppText(
        `🌿 *${city} वायु गुणवत्ता अपडेट*\n` +
          `• *वर्तमान AQI:* ${displayAqi} (${policy.category.label})\n` +
          `• *सलाह:* ${
            policy.outdoorSafe
              ? 'बाहरी गतिविधियों के लिए सामान्य दिन है। ' +
                policy.precautionGuidance
              : 'बाहर जाना सीमित रखें। मास्क: ' + policy.maskGuidance
          }\n` +
          `• *सही समय:* ${windowText}\n` +
          `• *आज का उपाय:* ${activeSwap}`
      );
    case 'Kannada':
      return sanitizeWhatsAppText(
        `🌿 *${city} ಗಾಳಿಯ ಗುಣಮಟ್ಟದ ಮಾಹಿತಿ*\n` +
          `• *ಇಂದಿನ AQI:* ${displayAqi} (${policy.category.label})\n` +
          `• *ಸಲಹೆ:* ${
            policy.outdoorSafe
              ? 'ಹೊರಾಂಗಣ ಚಟುವಟಿಕೆಗಳಿಗೆ ಸಾಮಾನ್ಯ ದಿನವಾಗಿದೆ. ' + policy.precautionGuidance
              : 'ಹೊರಗಿನ ಓಡಾಟ ಕಡಿಮೆ ಮಾಡಿ. ಮಾಸ್ಕ್: ' + policy.maskGuidance
          }\n` +
          `• *ಉತ್ತಮ ಸಮಯ:* ${windowText}\n` +
          `• *ಇಂದಿನ ಕ್ರಮ:* ${activeSwap}`
      );
    case 'Telugu':
      return sanitizeWhatsAppText(
        `🌿 *${city} గాలి నాణ్యత సమాచారం*\n` +
          `• *ప్రస్తుత AQI:* ${displayAqi} (${policy.category.label})\n` +
          `• *సూచన:* ${
            policy.outdoorSafe
              ? 'బయటి పనులకు సాధారణ రోజు. ' + policy.precautionGuidance
              : 'బయట తిరగడం తగ్గించండి. మాస్క్: ' + policy.maskGuidance
          }\n` +
          `• *మంచి సమయం:* ${windowText}\n` +
          `• *నేటి చర్య:* ${activeSwap}`
      );
    case 'Tamil':
      return sanitizeWhatsAppText(
        `🌿 *${city} காற்றின் தர தகவல்*\n` +
          `• *இன்றைய AQI:* ${displayAqi} (${policy.category.label})\n` +
          `• *ஆலோசனை:* ${
            policy.outdoorSafe
              ? 'வெளிப்புற செயல்பாடுகளுக்கு சாதாரண நாள். ' +
                policy.precautionGuidance
              : 'வெளியில் செல்வதைக் குறைக்கவும். முகக்கவசம்: ' + policy.maskGuidance
          }\n` +
          `• *சிறந்த நேரம்:* ${windowText}\n` +
          `• *இன்றைய செயல்:* ${activeSwap}`
      );
    default:
      return sanitizeWhatsAppText(
        `🌿 *${city} Air Quality Brief*\n` +
          `• *Live AQI:* ${displayAqi} (${policy.category.label})\n` +
          `• *Guidance:* ${policy.outdoorGuidance}. Mask: ${policy.maskGuidance}. ${policy.precautionGuidance}.\n` +
          `• *Best Window:* ${windowText}\n` +
          `• *Top Action:* ${activeSwap}`
      );
  }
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
  const policy = computeDeterministicAqiPolicy(displayAqi, standard, profile);
  const standardLabel = standard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI';

  const activeSwaps = ROUTINE_SWAP_OPTIONS.filter((s) => swaps[s.id]).map(
    (s) => s.toLabel
  );

  const languageRule =
    language === 'Hinglish'
      ? 'Write in natural conversational Indian Hinglish mixing Hindi words in Roman script ONLY (example: "Namaste family! Aaj Mysuru ka AQI 35 (Good) hai. Outdoor walk aur bacchon ke play ke liye accha din hai..."). NEVER write plain English and NEVER use Devanagari script.'
      : language === 'Hindi'
        ? 'Write in natural, clear Hindi using Devanagari script.'
        : language === 'Kannada'
          ? 'Write in natural, clear Kannada using Kannada script.'
          : `Write in natural, clear ${language}.`;

  const household =
    profile.profession === 'Student'
      ? `Student (outdoor sports: ${profile.outdoorSports ?? 'No'})`
      : profile.maritalStatus === 'Married'
        ? `Family household (children: ${profile.hasChildren ?? 'No'})`
        : 'Household commuter';

  const isCleanAir = typeof displayAqi === 'number' && displayAqi <= 50;
  const ventilationGuidance =
    isCleanAir && bestWindow
      ? `Air is clean right now; ${bestWindow.startLabel} – ${bestWindow.endLabel} is also a good ventilation window. Keep windows open for fresh airflow.`
      : isCleanAir
        ? 'Air is clean right now; keep windows open for fresh airflow.'
        : bestWindow && !bestWindow.isHighPollution
          ? `${bestWindow.startLabel} – ${bestWindow.endLabel} (avg ~${bestWindow.avgAqi}) is a good ventilation window.`
          : bestWindow
            ? `${bestWindow.startLabel} – ${bestWindow.endLabel} is the lowest-pollution window (avg ~${bestWindow.avgAqi}); ${policy.ventilationRule}.`
            : policy.ventilationRule;

  const prompt = `Create a concise, WhatsApp-ready Family & Apartment/RWA Air Quality Brief for ${aqiData.city.name}.
${languageRule}

MANDATORY POLICY FACTS (DO NOT CONTRADICT THESE IN ANY LANGUAGE):
- City: ${aqiData.city.name}
- AQI: ${displayAqi} ${standardLabel} (${policy.category.label})
- Outdoor Safe: ${policy.outdoorSafe ? 'YES — normal outdoor routine is fine' : 'NO — limit outdoor exposure'} (${policy.outdoorGuidance})
- Mask Required: ${policy.maskRequired ? `YES (${policy.maskGuidance})` : `NO (${policy.maskGuidance})`}
- Precaution: ${policy.precautionGuidance}
- Ventilation Guidance: ${ventilationGuidance}
- Top Action: ${activeSwaps[0] || 'Damp mopping (pocha) & kitchen exhaust pre-run'}
- Household: ${household} (${profile.healthSensitivities.join(', ')})

CRITICAL RULE:
- NEVER say "Avoid opening windows" or "Keep windows closed" during a clean/low-pollution window or when AQI <= 50.

Formatting rules:
- Use single asterisks *bold* ONLY (never **double asterisks**).
- Never write "+35" or stray plus signs before numbers.
- Include 3-4 short, scannable lines with clean UTF-8 emojis suitable for a family WhatsApp group.`;

  const raw = await callGeminiWithFallback({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 700,
    },
  });

  return sanitizeWhatsAppText(raw);
}
