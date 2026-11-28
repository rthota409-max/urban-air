import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { AlertCircle, MapPin } from 'lucide-react';
import {
  fetchNearbyMedicalCare,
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
import { HospitalEmergencyPanel } from './HospitalEmergencyPanel';
import { HospitalFiltersBar } from './HospitalFiltersBar';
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
          <HospitalFiltersBar
            activeCityName={activeCityName}
            isLoadingPlaces={isLoadingPlaces}
            facilityCount={facilities.length}
            filter={filter}
            onSelectFilter={setFilter}
            radiusKm={radiusKm}
            onSelectRadius={setRadiusKm}
            boostGeneral={boostGeneral}
            onToggleBoostGeneral={() => setBoostGeneral((prev) => !prev)}
            onRecenter={handleRecenter}
            onEmergencyShortcut={handleEmergencyShortcut}
          />

          {/* Emergency Breathing Shortcut Panel */}
          {emergencyMode && (
            <HospitalEmergencyPanel
              nearestEmergencyHospital={nearestEmergencyHospital}
              activeCityName={activeCityName}
              onClose={() => setEmergencyMode(false)}
            />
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
