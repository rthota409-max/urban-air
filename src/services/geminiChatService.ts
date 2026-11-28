import { NONE_HEALTH_OPTION } from '../constants/onboardingOptions';
import type { AqiStandard, BestOutdoorWindow, WaqiData } from '../types/aqi';
import type { MedicalFacility } from '../types/hospital';
import type { UserProfile } from '../types/profile';
import { formatPollutantName, getDisplayAqi } from '../utils/aqiAdvisory';
import { computeDeterministicAqiPolicy } from '../utils/aqiPolicy';
import {
  callGeminiWithFallback,
  streamGeminiWithFallback,
} from './geminiClient';

const CHATS_STORAGE_KEY = 'urban_air.chat_sessions.v2';
const ACTIVE_CHAT_ID_KEY = 'urban_air.active_chat_id.v2';
const LEGACY_CHAT_KEY = 'urban_air.ai_chat_history.v1';
const MAX_TURNS_IN_CONTEXT = 12;

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  status?: 'ok' | 'error';
  retryPrompt?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

/**
 * Clean repository abstraction for multi-chat persistence.
 * Structured so localStorage can be swapped for Firestore later.
 */
export interface ChatRepository {
  getChats(): ChatSession[];
  saveChats(chats: ChatSession[]): void;
  getActiveChatId(): string | null;
  setActiveChatId(id: string | null): void;
}

function sanitizeChatSessions(sessions: ChatSession[]): ChatSession[] {
  return sessions.map((chat) => {
    const cleanedMsgs = chat.messages.filter(
      (m) => !(m.role === 'model' && !m.text.trim())
    );
    const lastMsg = cleanedMsgs[cleanedMsgs.length - 1];
    if (lastMsg && lastMsg.role === 'user') {
      cleanedMsgs.push({
        id: `m-fallback-${Date.now()}`,
        role: 'model',
        text: 'Urban Air Assistant could not complete that reply. Click Retry below to resend.',
        timestamp: new Date().toISOString(),
        status: 'error',
        retryPrompt: lastMsg.text,
      });
    }
    return {
      ...chat,
      messages: cleanedMsgs,
    };
  });
}

class LocalStorageChatRepository implements ChatRepository {
  getChats(): ChatSession[] {
    try {
      const raw = window.localStorage.getItem(CHATS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatSession[];
        if (Array.isArray(parsed)) {
          return sanitizeChatSessions(parsed);
        }
        return [];
      }

      // Migrate legacy v1 single-thread history if it exists
      const legacyRaw = window.localStorage.getItem(LEGACY_CHAT_KEY);
      if (legacyRaw) {
        const legacyMsgs = JSON.parse(legacyRaw) as ChatMessage[];
        if (Array.isArray(legacyMsgs) && legacyMsgs.length > 0) {
          const firstUser = legacyMsgs.find((m) => m.role === 'user');
          const migrated: ChatSession = {
            id: `chat-${Date.now()}`,
            title: firstUser
              ? generateChatTitle(firstUser.text)
              : 'Previous chat',
            createdAt: legacyMsgs[0].timestamp || new Date().toISOString(),
            updatedAt:
              legacyMsgs[legacyMsgs.length - 1].timestamp ||
              new Date().toISOString(),
            messages: legacyMsgs,
          };
          this.saveChats([migrated]);
          this.setActiveChatId(migrated.id);
          window.localStorage.removeItem(LEGACY_CHAT_KEY);
          return [migrated];
        }
      }
      return [];
    } catch {
      return [];
    }
  }

  saveChats(chats: ChatSession[]): void {
    try {
      window.localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(chats));
    } catch {
      // Ignore storage quota errors
    }
  }

  getActiveChatId(): string | null {
    try {
      return window.localStorage.getItem(ACTIVE_CHAT_ID_KEY);
    } catch {
      return null;
    }
  }

  setActiveChatId(id: string | null): void {
    try {
      if (id) {
        window.localStorage.setItem(ACTIVE_CHAT_ID_KEY, id);
      } else {
        window.localStorage.removeItem(ACTIVE_CHAT_ID_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
}

export const chatRepository: ChatRepository = new LocalStorageChatRepository();

/** Derives a concise sidebar title from the user's opening chat message. */
export function generateChatTitle(firstMessage: string): string {
  const cleaned = firstMessage.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'New chat';
  if (cleaned.length <= 36) return cleaned;
  return `${cleaned.slice(0, 35).trimEnd()}…`;
}

/** Creates an empty, timestamped chat session ready for localStorage persistence. */
export function createNewChatSession(): ChatSession {
  const now = new Date().toISOString();
  return {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `chat-${Date.now()}`,
    title: 'New chat',
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

function buildSystemInstruction(
  data: WaqiData,
  profile: UserProfile,
  standard: AqiStandard,
  bestWindow: BestOutdoorWindow | null,
  nearestHospital: MedicalFacility | null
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
    ? `Computed Best Outdoor Window Today (Open-Meteo): ${bestWindow.summaryText}`
    : 'Computed Best Outdoor Window Today: Not available';

  const hospitalLine = nearestHospital
    ? `Nearest General/Emergency Hospital: ${nearestHospital.name}${
        nearestHospital.address ? ` (${nearestHospital.address})` : ''
      }${nearestHospital.phone ? ` · Phone: ${nearestHospital.phone}` : ''}`
    : 'Nearest Hospital: Check the Nearby Hospitals tab.';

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
- Share the nearest hospital details below and remind them they can use the "Trouble breathing?" button in the Nearby Hospitals tab for one-tap directions.
- ${hospitalLine}

MANDATORY DETERMINISTIC POLICY (DO NOT CONTRADICT THESE FACTS):
- Outdoor Activity: ${policy.outdoorGuidance}
- Mask Rule: ${policy.maskGuidance}
- Windows & Ventilation: ${policy.ventilationRule}
- Key Precaution: ${policy.precautionGuidance}
- Never claim "completely safe" or "No restrictions" if the user has any health sensitivity.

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
- Current AQI: ${displayAqi} (${category.label})
- Dominant Pollutant: ${formatPollutantName(data.dominentpol)}
- Measured Pollutants: ${pollutants || 'Not detailed'}
- Weather: ${weather || 'Not detailed'}
- ${bestWindowLine}

RESPONSE STYLE:
- Start with a clear, direct answer tailored to their profile and current AQI.
- Keep replies concise and easy to read: 3-5 short sentences or a brief summary with clean bullet points using "- " and **bold** key phrases.
- Do not use emojis or markdown # headings.`;
}

/**
 * Streams a multi-turn Urban Air Assistant reply grounded in live AQI,
 * user profile, ventilation window, and nearest emergency hospital.
 */
export async function streamUrbanAirChatMessage(
  history: ChatMessage[],
  userText: string,
  aqiData: WaqiData,
  profile: UserProfile,
  standard: AqiStandard,
  bestWindow: BestOutdoorWindow | null,
  nearestHospital: MedicalFacility | null,
  onChunk: (partialFullText: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const recentHistory = history.slice(-MAX_TURNS_IN_CONTEXT);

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

  return streamGeminiWithFallback(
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
    onChunk,
    signal
  );
}

/** Non-streaming fallback wrapper for Urban Air Assistant chat replies. */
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
  const recentHistory = history.slice(-MAX_TURNS_IN_CONTEXT);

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
