import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MedicalFacility } from '../../types/hospital';
import {
  buildHospitalDirectionsUrl,
  formatDistance,
  isGeneralOrEmergencyHospital,
  isNarrowSpecialtyFacility,
  rankFacilitiesForProfile,
  reverseGeocodeCity,
} from '../geoapifyService';

function makeFacility(
  overrides: Partial<MedicalFacility> = {}
): MedicalFacility {
  return {
    id: 'f1',
    name: 'Apollo Hospital',
    type: 'Hospital',
    address: 'MG Road, Mysuru',
    lat: 12.3,
    lng: 76.65,
    distanceMeters: 1200,
    phone: null,
    openingHours: null,
    ...overrides,
  };
}

describe('geoapifyService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats metric distances cleanly', () => {
    expect(formatDistance(450)).toBe('450 m');
    expect(formatDistance(2350)).toBe('2.4 km');
    expect(formatDistance(-1)).toBe('');
  });

  it('identifies narrow-specialty clinics vs general hospitals and ranks them', () => {
    const dental = makeFacility({ id: 'd1', name: 'Smile Dental Clinic' });
    const general = makeFacility({
      id: 'h1',
      name: 'District General Hospital',
      distanceMeters: 1800,
    });

    expect(isNarrowSpecialtyFacility(dental)).toBe(true);
    expect(isGeneralOrEmergencyHospital(general)).toBe(true);

    const ranked = rankFacilitiesForProfile([dental, general], true);
    expect(ranked[0].id).toBe('h1');
  });

  it('builds Google Maps directions URLs with facility name and coordinates', () => {
    const url = buildHospitalDirectionsUrl(makeFacility(), 'Mysuru');
    expect(url).toContain('google.com/maps/dir');
    expect(url).toContain('Apollo');
  });

  it('returns null on reverseGeocodeCity when API key is missing or HTTP fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Unauthorized', { status: 401 })
    );
    const city = await reverseGeocodeCity(12.3, 76.6);
    expect(city).toBeNull();
  });

  it('handles zero or missing distance and non-general clinic classification', () => {
    expect(formatDistance(0)).toBe('0 m');
    const eyeClinic = makeFacility({
      id: 'eye-1',
      name: 'Vision Eye Care Center',
      type: 'Clinic',
    });
    expect(isNarrowSpecialtyFacility(eyeClinic)).toBe(true);
    expect(isGeneralOrEmergencyHospital(eyeClinic)).toBe(false);
  });
});
