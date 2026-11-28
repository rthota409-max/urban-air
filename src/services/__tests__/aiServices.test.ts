import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NONE_HEALTH_OPTION } from '../../constants/onboardingOptions';
import type { WaqiData } from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import {
  calculateCommunityImpact,
  calculatePersonalImpact,
  getInitialRoutineSwaps,
} from '../../utils/routineImpact';
import {
  buildAdvisoryCacheKey,
  buildDeterministicFallbackAdvisory,
  computeProfileHash,
  getAqiBucket,
} from '../geminiAdvisoryService';
import {
  callGeminiWithFallback,
  streamGeminiWithFallback,
} from '../geminiClient';
import {
  buildDeterministicBriefFallback,
  buildDeterministicImpactBullets,
  sanitizeWhatsAppText,
} from '../routineAiService';

function makeProfile(): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'ai-user',
    fullName: 'Riya Sharma',
    age: 30,
    profession: 'Office / Indoor Worker',
    maritalStatus: 'Married',
    hasChildren: 'Yes',
    commuteMode: 'Car / Cab',
    outdoorSports: null,
    hasAirPurifier: 'No',
    healthSensitivities: ['Asthma'],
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

function makeAqiData(aqi = 150): WaqiData {
  return {
    aqi,
    idx: 12439,
    attributions: [],
    dominentpol: 'pm25',
    city: {
      geo: [12.305, 76.655],
      name: 'Hebbal 1st Stage, Mysuru',
      url: 'https://aqicn.org',
    },
    time: {
      s: '2026-11-28 12:00:00',
      tz: '+05:30',
      v: aqi,
      iso: new Date().toISOString(),
    },
    iaqi: { pm25: { v: aqi }, t: { v: 26 }, h: { v: 60 }, w: { v: 3 } },
  };
}

describe('AI services (advisory, routine, and geminiClient)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('computes deterministic advisory cache keys and fallback guidance', () => {
    const profile = makeProfile();
    expect(getAqiBucket(145)).toBe(29);
    expect(computeProfileHash(profile).length).toBeGreaterThan(2);
    expect(computeProfileHash(profile)).not.toBe(
      computeProfileHash({
        ...profile,
        healthSensitivities: [NONE_HEALTH_OPTION],
      })
    );
    const key = buildAdvisoryCacheKey(profile, 145, 'us_epa');
    expect(key).toContain('_29_us_epa');

    const fallback = buildDeterministicFallbackAdvisory(
      makeAqiData(180),
      profile,
      'us_epa',
      null
    );
    expect(fallback.advisory.headline.length).toBeGreaterThan(20);
    expect(fallback.advisory.recommendations).toHaveLength(3);
    expect(fallback.advisory.recommendations[2]).toContain('N95');

    const healthyProfile = {
      ...profile,
      healthSensitivities: [NONE_HEALTH_OPTION],
    };
    const lowFallback = buildDeterministicFallbackAdvisory(
      makeAqiData(25),
      healthyProfile,
      'us_epa',
      null
    );
    expect(lowFallback.advisory.headline).toContain('Good');
  });

  it('builds deterministic routine impact bullets and multilingual WhatsApp briefs', () => {
    const profile = makeProfile();
    const aqiData = makeAqiData(150);
    const swaps = getInitialRoutineSwaps(profile);
    const personal = calculatePersonalImpact(55, swaps, false);
    const community = calculateCommunityImpact(120, swaps);

    const bullets = buildDeterministicImpactBullets({
      aqiData,
      profile,
      standard: 'us_epa',
      swaps,
      personal,
      community,
    });
    expect(bullets).toHaveLength(3);
    expect(bullets[0]).toContain('Hebbal 1st Stage, Mysuru');

    const briefEn = buildDeterministicBriefFallback({
      aqiData,
      profile,
      standard: 'us_epa',
      language: 'English',
      bestWindow: null,
      swaps,
    });
    expect(briefEn).toContain('Hebbal 1st Stage');
    expect(sanitizeWhatsAppText('Hello **world**')).not.toContain('**');
  });

  it('routes callGeminiWithFallback through /api/gemini and handles responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ text: 'Proxy OK', model: 'gemini-2.5-flash-lite' }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      )
    );

    const result = await callGeminiWithFallback({
      contents: [{ role: 'user', parts: [{ text: 'Hi' }] }],
    });
    expect(result).toBe('Proxy OK');
  });

  it('parses SSE chunks in streamGeminiWithFallback', async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            'data: {"text":"Hello "}\n\ndata: {"text":"Mysuru"}\n\n'
          )
        );
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(stream, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      })
    );

    const onChunk = vi.fn();
    const full = await streamGeminiWithFallback(
      { contents: [{ role: 'user', parts: [{ text: 'Hi' }] }] },
      onChunk
    );
    expect(full).toBe('Hello Mysuru');
    expect(onChunk).toHaveBeenLastCalledWith('Hello Mysuru');
  });
});
