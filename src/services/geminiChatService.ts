import { NONE_HEALTH_OPTION } from '../constants/onboardingOptions';
import type { AqiStandard, BestOutdoorWindow, WaqiData } from '../types/aqi';
import type { MedicalFacility } from '../types/hospital';
import type { UserProfile } from '../types/profile';
import {
  formatPollutantName,
  getAqiCategory,
  STRICT_AQI_RULES_TEXT,
} from '../utils/aqiAdvisory';
import { callGeminiWithFallback } from './geminiClient';

const CHAT_STORAGE_KEY = 'urban_air.ai_chat_history.v1';
const MAX_STORED_MESSAGES = 40;

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

export function getStoredChatHistory(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChatHistory(messages: ChatMessage[]): void {
  try {
    const trimmed = messages.slice(-MAX_STORED_MESSAGES);
    window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredChatHistory(): void {
  try {
    window.localStorage.removeItem(CHAT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function buildSystemInstruction(
  data: WaqiData,
  profile: UserProfile,
  standard: AqiStandard,
  bestWindow: BestOutdoorWindow | null,
  nearestHospital: MedicalFacility | null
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
    ? `Computed Best Outdoor Window Today (Open-Meteo): ${bestWindow.summaryText}`
    : 'Computed Best Outdoor Window Today: Not available';

  const hospitalLine = nearestHospital
    ? `Nearest General/Emergency Hospital: ${nearestHospital.name}${
        nearestHospital.address ? ` (${nearestHospital.address})` : ''
      }${nearestHospital.phone ? ` · Phone: ${nearestHospital.phone}` : ''}`
    : 'Nearest Hospital: Check the Nearby Medical Care map section below.';

  return `You are the Urban Air Assistant, a calm, trustworthy personal advisor inside the Urban Air app.

STRICT SCOPE RULE (MANDATORY):
You MUST ONLY answer questions or give suggestions related to:
1. Air quality, AQI levels, pollutants, masks, ventilation, and respiratory health.
2. Work, daily routine, exercise, and outdoor scheduling affected by air quality.
3. Travel, commuting, and outdoor transit decisions reasoned through air quality.
4. Food, hydration, and nutrition suggestions that support respiratory health or help cope with air pollution exposure.

If the user asks ANYTHING unrelated to these topics (for example: math calculations, coding, general trivia, history, homework, entertainment, or unrelated advice), politely refuse in 1-2 short sentences. State clearly that you can only assist with air quality and how it affects their health, work, routine, travel, or food choices. Never answer the unrelated question, even partially.

EMERGENCY SYMPTOM PROTOCOL (MANDATORY):
If the user reports severe symptoms such as chest pain, severe wheezing, or difficulty breathing:
- Immediately advise seeking urgent medical care and calling local emergency helplines (108 or 112 in India, or their local emergency number).
- Share the nearest hospital details below and remind them they can use the "Trouble breathing?" button in the Nearby Medical Care section for one-tap directions.
- ${hospitalLine}

${STRICT_AQI_RULES_TEXT}

USER PERSONALIZATION PROFILE (Always keep this in mind):
- Name: ${profile.fullName}
- Age: ${profile.age}
- Daily Routine / Profession: ${profile.profession}
- Commute Mode: ${commuteLine}
- Household / Activity: ${household}
- Home Air Purifier: ${purifierLine}
- Health Sensitivities: ${sensitivities}

CURRENT LIVE AIR QUALITY CONTEXT:
- Station / Location: ${data.city.name}
- Scale: ${standardLabel}
- Current AQI: ${data.aqi} (${category.label})
- Dominant Pollutant: ${formatPollutantName(data.dominentpol)}
- Measured Pollutants: ${pollutants || 'Not detailed'}
- Weather: ${weather || 'Not detailed'}
- ${bestWindowLine}

RESPONSE STYLE:
- Start with a clear, direct answer tailored to their profile and current AQI.
- Keep replies concise and easy to read: 3-5 short sentences or a brief summary with 2-3 bullet points using "- " and **bold** key phrases.
- Do not use emojis or markdown headings (# or ###).`;
}

export async function sendUrbanAirChatMessage(
  history: ChatMessage[],
  userText: string,
  aqiData: WaqiData,
  profile: UserProfile,
  standard: AqiStandard,
  bestWindow: BestOutdoorWindow | null,
  nearestHospital: MedicalFacility | null,
  signal?: AbortSignal
): Promise<string> {
  const recentHistory = history.slice(-16);

  const contents = [
    ...recentHistory.map((msg) => ({
      role: msg.role,
      parts: [{ text: msg.text }],
    })),
    {
      role: 'user',
      parts: [{ text: userText }],
    },
  ];

  return callGeminiWithFallback(
    {
      systemInstruction: {
        parts: [
          {
            text: buildSystemInstruction(
              aqiData,
              profile,
              standard,
              bestWindow,
              nearestHospital
            ),
          },
        ],
      },
      contents,
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 2048,
      },
    },
    signal
  );
}
