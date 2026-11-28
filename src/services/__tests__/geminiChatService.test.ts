import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import type { WaqiData } from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import {
  chatRepository,
  createNewChatSession,
  generateChatTitle,
  streamUrbanAirChatMessage,
} from '../geminiChatService';

const streamGeminiMock = vi.fn();

vi.mock('../geminiClient', () => ({
  streamGeminiWithFallback: (...args: unknown[]) => streamGeminiMock(...args),
  generateGeminiWithFallback: vi.fn(),
}));

function makeProfile(): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'user-chat',
    fullName: 'Ramcharan',
    age: 24,
    profession: 'Student',
    maritalStatus: 'Single',
    hasChildren: 'No',
    commuteMode: 'Car / Cab',
    outdoorSports: 'Yes',
    hasAirPurifier: 'No',
    healthSensitivities: [NONE_HEALTH_OPTION],
    location: {
      preference: 'while_using',
      status: 'granted',
      coordinates: { latitude: 12.305, longitude: 76.655, capturedAt: now },
      city: 'Mysuru',
    },
    createdAt: now,
    updatedAt: now,
  };
}

function makeAqiData(): WaqiData {
  return {
    aqi: 45,
    idx: 12439,
    attributions: [],
    dominentpol: 'pm25',
    city: {
      geo: [12.3, 76.65],
      name: 'Hebbal 1st Stage, Mysuru',
      url: 'https://aqicn.org',
    },
    time: {
      s: '2026-11-28 12:00:00',
      tz: '+05:30',
      v: 45,
      iso: new Date().toISOString(),
    },
    iaqi: { pm25: { v: 45 }, t: { v: 26 }, h: { v: 60 }, w: { v: 3 } },
  };
}

describe('geminiChatService', () => {
  beforeEach(() => {
    window.localStorage.clear();
    streamGeminiMock.mockReset();
  });

  it('generates clean chat titles and truncates long prompts', () => {
    expect(generateChatTitle('   ')).toBe('New chat');
    expect(generateChatTitle('Is it safe outside?')).toBe(
      'Is it safe outside?'
    );
    expect(
      generateChatTitle(
        'This is a very long question about air quality and masks in Mysuru today'
      ).endsWith('…')
    ).toBe(true);
  });

  it('persists and retrieves chat sessions and active chat ID in localStorage', () => {
    const session = createNewChatSession();
    chatRepository.saveChats([session]);
    chatRepository.setActiveChatId(session.id);

    const loaded = chatRepository.getChats();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].id).toBe(session.id);
    expect(chatRepository.getActiveChatId()).toBe(session.id);

    chatRepository.setActiveChatId(null);
    expect(chatRepository.getActiveChatId()).toBeNull();
  });

  it('builds grounded system context and forwards streamed Gemini responses', async () => {
    streamGeminiMock.mockImplementation(async (_payload, onChunk) => {
      onChunk('Air is **Good** today.');
      return 'Air is **Good** today.';
    });

    const onChunk = vi.fn();
    const reply = await streamUrbanAirChatMessage(
      [],
      'Can I go for a run?',
      makeAqiData(),
      makeProfile(),
      'us_epa',
      null,
      null,
      onChunk
    );

    expect(reply).toBe('Air is **Good** today.');
    expect(onChunk).toHaveBeenCalledWith('Air is **Good** today.');
    const payload = streamGeminiMock.mock.calls[0][0] as {
      systemInstruction: { parts: Array<{ text: string }> };
    };
    expect(payload.systemInstruction.parts[0].text).toContain('Ramcharan');
    expect(payload.systemInstruction.parts[0].text).toContain(
      'Hebbal 1st Stage, Mysuru'
    );
  });

  it('propagates errors cleanly when Gemini stream fails', async () => {
    streamGeminiMock.mockRejectedValueOnce(new Error('Service busy'));

    await expect(
      streamUrbanAirChatMessage(
        [],
        'Hello',
        makeAqiData(),
        makeProfile(),
        'us_epa',
        null,
        null,
        vi.fn()
      )
    ).rejects.toThrow('Service busy');
  });
});
