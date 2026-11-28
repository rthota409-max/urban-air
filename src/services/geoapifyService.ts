import type { MedicalCategoryFilter, MedicalFacility } from '../types/hospital';

export function getGeoapifyApiKey(): string {
  return (
    (import.meta.env.VITE_GEOAPIFY_API_KEY as string | undefined)?.trim() ?? ''
  );
}

const CATEGORY_MAP: Record<MedicalCategoryFilter, string> = {
  all: 'healthcare.hospital,healthcare.clinic_or_praxis',
  hospital: 'healthcare.hospital',
  clinic: 'healthcare.clinic_or_praxis',
};

export function formatDistance(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return '';
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export interface AutocompleteLocation {
  id: string;
  label: string;
  city: string;
  lat: number;
  lng: number;
}

interface GeoapifyAutocompleteResponse {
  features?: Array<{
    properties?: {
      place_id?: string;
      formatted?: string;
      city?: string;
      town?: string;
      village?: string;
      state?: string;
      country?: string;
      lat?: number;
      lon?: number;
    };
  }>;
}

export async function reverseGeocodeCity(
  lat: number,
  lng: number
): Promise<string | null> {
  const apiKey = getGeoapifyApiKey();
  if (!apiKey) return null;
  try {
    const res = await fetch(
      `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lng}&apiKey=${apiKey}`
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      features?: Array<{
        properties?: {
          city?: string;
          county?: string;
          state_district?: string;
        };
      }>;
    };
    const props = json.features?.[0]?.properties;
    return props?.city || props?.state_district || props?.county || null;
  } catch {
    return null;
  }
}

export async function searchLocationAutocomplete(
  query: string,
  signal?: AbortSignal
): Promise<AutocompleteLocation[]> {
  const apiKey = getGeoapifyApiKey();
  const trimmed = query.trim();
  if (!apiKey || trimmed.length < 2) return [];

  const url =
    `https://api.geoapify.com/v1/geocode/autocomplete` +
    `?text=${encodeURIComponent(trimmed)}` +
    `&limit=5` +
    `&apiKey=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, { signal });
  if (!response.ok) return [];

  const data = (await response.json()) as GeoapifyAutocompleteResponse;
  const features = Array.isArray(data.features) ? data.features : [];

  return features
    .filter(
      (f) =>
        typeof f.properties?.lat === 'number' &&
        typeof f.properties?.lon === 'number'
    )
    .map((f) => {
      const p = f.properties!;
      const city = p.city || p.town || p.village || p.formatted || trimmed;
      return {
        id: p.place_id || `${p.lat}-${p.lon}`,
        label: p.formatted || city,
        city,
        lat: p.lat!,
        lng: p.lon!,
      };
    });
}

const NARROW_SPECIALTY_KEYWORDS = [
  'eye',
  'ophthalm',
  'vision',
  'netralaya',
  'dental',
  'dentist',
  'orthodont',
  'speech',
  'hearing',
  'ent ',
  'skin',
  'derma',
  'hair',
  'cosmetic',
  'fertility',
  'ivf',
  'maternity',
  'kidney',
  'nephro',
  'ortho',
  'veterinary',
  'pet ',
  'ayurved',
  'homeopath',
  'physio',
];

const GENERAL_PRIORITY_KEYWORDS = [
  'general',
  'multi',
  'emergency',
  'trauma',
  'chest',
  'pulmon',
  'respiratory',
  'cardio',
  'heart',
  'medical college',
  'district hospital',
  'apollo',
  'fortis',
  'manipal',
  'narayana',
  'j.s.s',
  'jss',
];

export function isNarrowSpecialtyFacility(facility: MedicalFacility): boolean {
  const lower = facility.name.toLowerCase();
  return NARROW_SPECIALTY_KEYWORDS.some((kw) => lower.includes(kw));
}

export function isGeneralOrEmergencyHospital(
  facility: MedicalFacility
): boolean {
  if (facility.type !== 'Hospital') return false;
  if (isNarrowSpecialtyFacility(facility)) return false;
  return true;
}

export function buildHospitalDirectionsUrl(
  facility: MedicalFacility,
  activeCityName?: string
): string {
  const hasRealName =
    facility.name &&
    facility.name.trim().length > 0 &&
    facility.name !== 'Unnamed Medical Center';
  if (hasRealName) {
    const dest = `${facility.name},${facility.address || activeCityName || ''}`;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${facility.lat},${facility.lng}`;
}

export function rankFacilitiesForProfile(
  facilities: MedicalFacility[],
  filterGeneralAndRespiratoryOnly: boolean
): MedicalFacility[] {
  const pool = filterGeneralAndRespiratoryOnly
    ? facilities.filter((f) => !isNarrowSpecialtyFacility(f))
    : [...facilities];

  const score = (f: MedicalFacility): number => {
    const lower = f.name.toLowerCase();
    if (isNarrowSpecialtyFacility(f)) return 2;
    if (
      f.type === 'Hospital' &&
      GENERAL_PRIORITY_KEYWORDS.some((kw) => lower.includes(kw))
    ) {
      return 0;
    }
    if (f.type === 'Hospital') return 0;
    return 1;
  };

  return pool.sort((a, b) => {
    const tierDiff = score(a) - score(b);
    if (tierDiff !== 0) return tierDiff;
    return a.distanceMeters - b.distanceMeters;
  });
}

interface GeoapifyPlaceFeature {
  properties?: {
    place_id?: string;
    name?: string;
    formatted?: string;
    address_line2?: string;
    distance?: number;
    lat?: number;
    lon?: number;
    categories?: string[];
    contact?: {
      phone?: string;
    };
    opening_hours?: string;
  };
}

interface GeoapifyPlacesResponse {
  features?: GeoapifyPlaceFeature[];
}

function normalizeFacilityName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function metadataRichnessScore(f: MedicalFacility): number {
  let score = 0;
  if (f.phone) score += 2;
  if (f.openingHours) score += 2;
  if (f.address) score += 1;
  if (f.type === 'Hospital') score += 1;
  return score;
}

export async function fetchNearbyMedicalCare(params: {
  lat: number;
  lng: number;
  radiusMeters: number;
  filter: MedicalCategoryFilter;
  signal?: AbortSignal;
}): Promise<MedicalFacility[]> {
  const apiKey = getGeoapifyApiKey();
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }

  const categories = CATEGORY_MAP[params.filter];
  const limit = params.radiusMeters >= 10000 ? 40 : 20;

  // CRITICAL: Geoapify requires longitude,latitude order in filter=circle and bias=proximity
  const url =
    `https://api.geoapify.com/v2/places` +
    `?categories=${encodeURIComponent(categories)}` +
    `&filter=circle:${params.lng},${params.lat},${params.radiusMeters}` +
    `&bias=proximity:${params.lng},${params.lat}` +
    `&limit=${limit}` +
    `&apiKey=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, { signal: params.signal });
  if (!response.ok) {
    throw new Error(`Geoapify Places API returned HTTP ${response.status}.`);
  }

  const data = (await response.json()) as GeoapifyPlacesResponse;
  const features = Array.isArray(data.features) ? data.features : [];

  const seenIds = new Set<string>();
  const facilities: MedicalFacility[] = [];

  for (const feature of features) {
    const props = feature.properties;
    if (
      !props ||
      typeof props.lat !== 'number' ||
      typeof props.lon !== 'number'
    ) {
      continue;
    }

    const id =
      props.place_id || `${props.lat.toFixed(5)}-${props.lon.toFixed(5)}`;
    if (seenIds.has(id)) continue;

    const rawName = props.name?.trim();
    if (!rawName) continue;

    seenIds.add(id);

    const categoriesList = Array.isArray(props.categories)
      ? props.categories
      : [];
    const isHospital = categoriesList.includes('healthcare.hospital');

    const candidate: MedicalFacility = {
      id,
      name: rawName || 'Unnamed Medical Center',
      address: props.formatted || props.address_line2 || '',
      distanceMeters: typeof props.distance === 'number' ? props.distance : 0,
      lat: props.lat,
      lng: props.lon,
      type: isHospital ? 'Hospital' : 'Clinic',
      phone: props.contact?.phone || null,
      openingHours: props.opening_hours || null,
    };

    const candidateNorm = normalizeFacilityName(candidate.name);
    const existingIndex = facilities.findIndex((existing) => {
      if (normalizeFacilityName(existing.name) !== candidateNorm) return false;
      return (
        haversineMeters(
          existing.lat,
          existing.lng,
          candidate.lat,
          candidate.lng
        ) <= 150
      );
    });

    if (existingIndex === -1) {
      facilities.push(candidate);
    } else {
      const existing = facilities[existingIndex];
      const existingScore = metadataRichnessScore(existing);
      const candidateScore = metadataRichnessScore(candidate);
      if (
        candidateScore > existingScore ||
        (candidateScore === existingScore &&
          candidate.distanceMeters < existing.distanceMeters)
      ) {
        facilities[existingIndex] = candidate;
      }
    }
  }

  facilities.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return facilities;
}
