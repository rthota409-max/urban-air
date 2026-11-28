import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import {
  AlertCircle,
  ExternalLink,
  LocateFixed,
  MapPin,
  Phone,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  buildHospitalDirectionsUrl,
  fetchNearbyMedicalCare,
  formatDistance,
  getGeoapifyApiKey,
  isGeneralOrEmergencyHospital,
  rankFacilitiesForProfile,
} from '../../services/geoapifyService';
import type {
  MedicalCategoryFilter,
  MedicalFacility,
  RadiusKm,
} from '../../types/hospital';
import { Button } from '../ui/Button';
import { HospitalCard } from './HospitalCard';
import { useHospitalMap } from './useHospitalMap';

interface NearbyHospitalsSectionProps {
  userLat?: number;
  userLng?: number;
  activeCityName?: string;
  isActiveTab?: boolean;
  hasHighRiskCondition?: boolean;
  emergencyTriggerCount?: number;
  onNearestHospitalChange?: (hospital: MedicalFacility | null) => void;
}

const FILTER_OPTIONS: ReadonlyArray<{
  value: MedicalCategoryFilter;
  label: string;
}> = [
  { value: 'all', label: 'All' },
  { value: 'hospital', label: 'Hospitals' },
  { value: 'clinic', label: 'Clinics' },
];

const RADIUS_OPTIONS: readonly RadiusKm[] = [3, 5, 10];

export function NearbyHospitalsSection({
  userLat,
  userLng,
  activeCityName,
  isActiveTab = true,
  hasHighRiskCondition = false,
  emergencyTriggerCount = 0,
  onNearestHospitalChange,
}: NearbyHospitalsSectionProps) {
  const apiKey = getGeoapifyApiKey();

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    () =>
      typeof userLat === 'number' && typeof userLng === 'number'
        ? { lat: userLat, lng: userLng }
        : null
  );
  const [geoStatus, setGeoStatus] = useState<
    'idle' | 'loading' | 'ready' | 'denied'
  >(() =>
    typeof userLat === 'number' && typeof userLng === 'number'
      ? 'ready'
      : 'idle'
  );
  const [geoError, setGeoError] = useState<string | null>(null);

  const [filter, setFilter] = useState<MedicalCategoryFilter>('all');
  const [radiusKm, setRadiusKm] = useState<RadiusKm>(5);
  const [boostGeneral, setBoostGeneral] =
    useState<boolean>(hasHighRiskCondition);
  const [rawFacilities, setRawFacilities] = useState<MedicalFacility[]>([]);
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [emergencyMode, setEmergencyMode] = useState(false);

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const facilities = useMemo(
    () => rankFacilitiesForProfile(rawFacilities, boostGeneral),
    [rawFacilities, boostGeneral]
  );

  const { mapContainerRef, flyToFacility, recenterMap } = useHospitalMap({
    apiKey,
    coords,
    radiusKm,
    isActiveTab,
    facilities,
    selectedId,
    activeCityName,
    cardRefs,
    onSelectId: setSelectedId,
  });

  const nearestEmergencyHospital = useMemo(() => {
    if (facilities.length === 0) return null;
    const general = facilities.find(isGeneralOrEmergencyHospital);
    return general ?? facilities[0];
  }, [facilities]);

  useEffect(() => {
    onNearestHospitalChange?.(nearestEmergencyHospital);
  }, [nearestEmergencyHospital, onNearestHospitalChange]);

  const requestGeolocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('denied');
      setGeoError('Geolocation is not supported by your browser.');
      return;
    }

    setGeoStatus('loading');
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setGeoStatus('ready');
      },
      (err) => {
        setGeoStatus('denied');
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission is needed to find nearby hospitals and clinics.'
            : 'Unable to determine your current location right now.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    if (typeof userLat === 'number' && typeof userLng === 'number') {
      setCoords({ lat: userLat, lng: userLng });
      setGeoStatus('ready');
      setGeoError(null);
      return;
    }
    requestGeolocation();
  }, [userLat, userLng, requestGeolocation]);

  // Fetch nearby medical care whenever coords, filter, or radius changes
  useEffect(() => {
    if (!apiKey || !coords) return;

    const controller = new AbortController();
    setIsLoadingPlaces(true);
    setPlacesError(null);
    setSelectedId(null);

    fetchNearbyMedicalCare({
      lat: coords.lat,
      lng: coords.lng,
      radiusMeters: radiusKm * 1000,
      filter,
      signal: controller.signal,
    })
      .then((results) => {
        setRawFacilities(results);
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        setPlacesError(
          err instanceof Error
            ? err.message
            : 'Unable to load nearby medical facilities.'
        );
      })
      .finally(() => {
        setIsLoadingPlaces(false);
      });

    return () => controller.abort();
  }, [apiKey, coords, filter, radiusKm]);

  const handleSelectFacility = useCallback(
    (facility: MedicalFacility) => {
      setSelectedId(facility.id);
      flyToFacility(facility);
      const cardEl = cardRefs.current.get(facility.id);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    },
    [flyToFacility]
  );

  const handleEmergencyShortcut = useCallback(() => {
    setEmergencyMode(true);
    if (nearestEmergencyHospital) {
      handleSelectFacility(nearestEmergencyHospital);
    }
  }, [nearestEmergencyHospital, handleSelectFacility]);

  useEffect(() => {
    if (emergencyTriggerCount > 0) {
      handleEmergencyShortcut();
    }
  }, [emergencyTriggerCount, handleEmergencyShortcut]);

  const handleRecenter = () => {
    setSelectedId(null);
    recenterMap();
  };

  if (!apiKey) {
    return (
      <section
        id="section-hospitals"
        className="scroll-mt-24 rounded-3xl border border-[#E3E3E3] bg-white p-6"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FCE8E6] text-[#B3261E]">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-medium text-[#1F1F1F]">
              Nearby Medical Care Unavailable
            </h2>
            <p className="mt-1 text-sm text-[#444746]">
              Missing{' '}
              <code className="rounded bg-[#F0F4F9] px-1.5 py-0.5 text-xs">
                VITE_GEOAPIFY_API_KEY
              </code>{' '}
              environment variable. Add your Geoapify API key to enable the
              interactive hospital map.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (geoStatus === 'denied' && !coords) {
    return (
      <section
        id="section-hospitals"
        className="scroll-mt-24 rounded-3xl border border-[#E3E3E3] bg-white p-8 text-center"
      >
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
          <MapPin className="h-5 w-5" />
        </div>
        <h2 className="text-base font-medium text-[#1F1F1F]">
          Enable Location for Nearby Medical Care
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#444746]">
          {geoError ||
            'Allow location access to view nearby hospitals and clinics on the map.'}
        </p>
        <div className="mt-5 flex justify-center">
          <Button variant="primary" onClick={requestGeolocation}>
            Allow Location Access
          </Button>
        </div>
      </section>
    );
  }

  if (geoStatus === 'loading' || !coords) {
    return (
      <section
        id="section-hospitals"
        className="scroll-mt-24 rounded-3xl border border-[#E3E3E3] bg-white p-6"
      >
        <div className="h-[420px] animate-pulse rounded-2xl bg-[#F0F4F9]" />
      </section>
    );
  }

  return (
    <section
      id="section-hospitals"
      aria-label="Nearby Medical Care"
      className="scroll-mt-24 overflow-hidden rounded-3xl border border-[#E3E3E3] bg-white"
    >
      <div className="flex flex-col lg:h-[640px] lg:flex-row">
        {/* Left Panel: Controls + Scrollable Hospital List (below map on mobile) */}
        <div className="order-2 flex w-full flex-col border-t border-[#E3E3E3] lg:order-1 lg:h-full lg:w-[400px] lg:shrink-0 lg:border-t-0 lg:border-r">
          {/* Top Control Bar */}
          <div className="space-y-3 border-b border-[#E3E3E3] p-4 sm:p-5">
            {activeCityName && (
              <p className="text-[11px] font-medium text-[#0B57D0]">
                Showing emergency care near {activeCityName}
              </p>
            )}
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <h2 className="whitespace-nowrap text-base font-medium text-[#1F1F1F]">
                  Nearby Hospitals
                </h2>
                <span className="shrink-0 rounded-full bg-[#F0F4F9] px-2.5 py-0.5 text-xs font-medium text-[#444746]">
                  {isLoadingPlaces ? '...' : `${facilities.length} found`}
                </span>
              </div>

              <button
                type="button"
                onClick={handleRecenter}
                title="Recenter map to your location"
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E3E3E3] bg-white px-3 py-1 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#F0F4F9] cursor-pointer"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                Recenter
              </button>
            </div>

            {/* Category Filter Chips + Emergency Shortcut */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Facility type filter"
              >
                {FILTER_OPTIONS.map((opt) => {
                  const active = filter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(opt.value)}
                      className={[
                        'rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]',
                        active
                          ? 'bg-[#D3E3FD] text-[#041E49] border border-[#0B57D0]'
                          : 'bg-white text-[#444746] border border-[#E3E3E3] hover:bg-[#F0F4F9]',
                      ].join(' ')}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleEmergencyShortcut}
                className="inline-flex items-center gap-1 rounded-full border border-[#FCE8E6] bg-[#FCE8E6] px-3 py-1 text-xs font-medium text-[#B3261E] transition-colors hover:bg-[#F9DEDC] cursor-pointer"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Trouble breathing?
              </button>
            </div>

            {/* Radius Selector + Smart Medical Ranking Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex items-center gap-1.5"
                role="group"
                aria-label="Search radius"
              >
                <span className="mr-0.5 text-xs text-[#444746]">Radius:</span>
                {RADIUS_OPTIONS.map((km) => {
                  const active = radiusKm === km;
                  return (
                    <button
                      key={km}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setRadiusKm(km)}
                      className={[
                        'rounded-full px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]',
                        active
                          ? 'bg-[#D3E3FD] text-[#041E49] border border-[#0B57D0]'
                          : 'bg-white text-[#444746] border border-[#E3E3E3] hover:bg-[#F0F4F9]',
                      ].join(' ')}
                    >
                      {km} km
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setBoostGeneral((prev) => !prev)}
                className={[
                  'rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                  boostGeneral
                    ? 'bg-[#D3E3FD] text-[#041E49] border border-[#0B57D0]'
                    : 'bg-white text-[#444746] border border-[#E3E3E3] hover:bg-[#F0F4F9]',
                ].join(' ')}
              >
                General &amp; Respiratory
              </button>
            </div>
          </div>

          {/* Emergency Breathing Shortcut Panel */}
          {emergencyMode && (
            <div className="border-b border-[#FCE8E6] bg-[#FCE8E6]/65 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#B3261E]">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>Immediate Breathing Assistance</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEmergencyMode(false)}
                  aria-label="Close emergency card"
                  className="rounded-full p-0.5 text-[#444746] hover:bg-white/60 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <a
                  href="tel:108"
                  className="inline-flex items-center gap-1 rounded-full bg-[#B3261E] px-3 py-1 text-xs font-medium text-white hover:bg-[#8C1D18]"
                >
                  <Phone className="h-3 w-3" />
                  Call 108 (Ambulance)
                </a>
                <a
                  href="tel:112"
                  className="inline-flex items-center gap-1 rounded-full border border-[#B3261E] bg-white px-3 py-1 text-xs font-medium text-[#B3261E] hover:bg-[#FCE8E6]"
                >
                  <Phone className="h-3 w-3" />
                  Call 112 (Emergency)
                </a>
              </div>

              {nearestEmergencyHospital && (
                <div className="mt-2.5 rounded-xl border border-[#E3E3E3] bg-white p-3">
                  <p className="text-xs font-semibold text-[#1F1F1F]">
                    Nearest: {nearestEmergencyHospital.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#444746]">
                    {formatDistance(nearestEmergencyHospital.distanceMeters)}{' '}
                    away
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a
                      href={buildHospitalDirectionsUrl(
                        nearestEmergencyHospital,
                        activeCityName
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-[#B3261E] px-3 py-1 text-xs font-medium text-white hover:bg-[#8C1D18]"
                    >
                      Get Directions
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    {nearestEmergencyHospital.phone && (
                      <a
                        href={`tel:${nearestEmergencyHospital.phone}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[#E3E3E3] bg-white px-3 py-1 text-xs font-medium text-[#0B57D0] hover:bg-[#F0F4F9]"
                      >
                        <Phone className="h-3 w-3" />
                        Call
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Scrollable List */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4 max-h-[420px] lg:max-h-none">
            {isLoadingPlaces ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="h-32 animate-pulse rounded-2xl border border-[#E3E3E3] bg-[#F0F4F9]"
                  />
                ))}
              </div>
            ) : placesError ? (
              <div className="rounded-2xl border border-[#E3E3E3] bg-[#FCE8E6]/40 p-4 text-center">
                <p className="text-xs text-[#B3261E]">{placesError}</p>
              </div>
            ) : facilities.length === 0 ? (
              <div className="rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-6 text-center">
                <p className="text-sm font-medium text-[#1F1F1F]">
                  No facilities found within {radiusKm} km
                </p>
                <p className="mt-1 text-xs text-[#444746]">
                  Try switching the category filter or expanding your search
                  radius.
                </p>
                {radiusKm < 10 && (
                  <div className="mt-4 flex justify-center">
                    <Button
                      variant="primary"
                      onClick={() => setRadiusKm(10)}
                      className="px-4 py-1.5 text-xs"
                    >
                      Expand to 10 km
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              facilities.map((facility) => (
                <HospitalCard
                  key={facility.id}
                  facility={facility}
                  activeCityName={activeCityName}
                  isSelected={facility.id === selectedId}
                  onSelect={handleSelectFacility}
                  cardRef={(el) => {
                    if (el) {
                      cardRefs.current.set(facility.id, el);
                    } else {
                      cardRefs.current.delete(facility.id);
                    }
                  }}
                />
              ))
            )}
          </div>
        </div>

        {/* Right Panel: Interactive Leaflet Map (on top on mobile) */}
        <div className="order-1 h-[320px] w-full lg:order-2 lg:h-full lg:flex-1">
          <div ref={mapContainerRef} className="h-full w-full" />
        </div>
      </div>
    </section>
  );
}
