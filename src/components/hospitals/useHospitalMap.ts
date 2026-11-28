import { useCallback, useEffect, useRef, type RefObject } from 'react';
import L from 'leaflet';
import type { MedicalFacility, RadiusKm } from '../../types/hospital';
import {
  buildPopupHtml,
  createMedicalPinIcon,
  createUserLocationIcon,
  spreadOverlappingCoordinates,
} from './hospitalMapHelpers';

interface UseHospitalMapParams {
  apiKey: string;
  coords: { lat: number; lng: number } | null;
  radiusKm: RadiusKm;
  isActiveTab: boolean;
  facilities: MedicalFacility[];
  selectedId: string | null;
  activeCityName?: string;
  cardRefs: RefObject<Map<string, HTMLDivElement>>;
  onSelectId: (id: string | null) => void;
}

/** Manages the Leaflet map lifecycle, radius circle, and facility marker sync. */
export function useHospitalMap({
  apiKey,
  coords,
  radiusKm,
  isActiveTab,
  facilities,
  selectedId,
  activeCityName,
  cardRefs,
  onSelectId,
}: UseHospitalMapParams) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const markerByIdRef = useRef<Map<string, L.Marker>>(new Map());

  useEffect(() => {
    if (!apiKey || !coords || !mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 14,
      zoomControl: true,
      zoomAnimation: false,
    });

    const tileUrl = L.Browser.retina
      ? `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}@2x.png?apiKey=${apiKey}`
      : `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${apiKey}`;

    L.tileLayer(tileUrl, {
      attribution: 'Powered by Geoapify | © OpenStreetMap contributors',
      maxZoom: 20,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    L.marker([coords.lat, coords.lng], {
      icon: createUserLocationIcon(),
      zIndexOffset: 1000,
      title: 'Your current location',
      alt: 'Your current location',
    })
      .bindPopup(
        '<div style="font-size:12px;font-weight:500;color:#1F1F1F;">Your current location</div>',
        { className: 'ua-leaflet-popup' }
      )
      .addTo(map);

    mapInstanceRef.current = map;
    markersLayerRef.current = markersLayer;
    const markerMap = markerByIdRef.current;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      radiusCircleRef.current = null;
      markerMap.clear();
    };
  }, [apiKey, coords]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !coords) return;

    if (radiusCircleRef.current) {
      radiusCircleRef.current.remove();
    }

    const circle = L.circle([coords.lat, coords.lng], {
      radius: radiusKm * 1000,
      color: '#0B57D0',
      weight: 1.5,
      opacity: 0.45,
      fillColor: '#D3E3FD',
      fillOpacity: 0.14,
    }).addTo(map);

    radiusCircleRef.current = circle;
    map.fitBounds(circle.getBounds(), { padding: [24, 24], animate: false });
  }, [coords, radiusKm]);

  useEffect(() => {
    if (!isActiveTab || !mapInstanceRef.current) return;
    const timer = window.setTimeout(() => {
      mapInstanceRef.current?.invalidateSize({ animate: false });
      if (radiusCircleRef.current) {
        mapInstanceRef.current?.fitBounds(radiusCircleRef.current.getBounds(), {
          padding: [24, 24],
          animate: false,
        });
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [isActiveTab]);

  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapInstanceRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    markerByIdRef.current.clear();

    const spreadCoords = spreadOverlappingCoordinates(facilities);

    facilities.forEach((facility) => {
      const isSelected = facility.id === selectedId;
      const [pinLat, pinLng] = spreadCoords.get(facility.id) ?? [
        facility.lat,
        facility.lng,
      ];

      const marker = L.marker([pinLat, pinLng], {
        icon: createMedicalPinIcon(isSelected),
        zIndexOffset: isSelected ? 900 : 100,
        title: facility.name,
        alt: `${facility.name} (${facility.type})`,
      });

      marker.bindPopup(buildPopupHtml(facility, activeCityName), {
        className: 'ua-leaflet-popup',
      });

      marker.on('click', () => {
        onSelectId(facility.id);
        const cardEl = cardRefs.current.get(facility.id);
        if (cardEl) {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });

      marker.addTo(layer);
      markerByIdRef.current.set(facility.id, marker);
    });
  }, [facilities, selectedId, activeCityName, cardRefs, onSelectId]);

  const flyToFacility = useCallback((facility: MedicalFacility) => {
    const map = mapInstanceRef.current;
    if (map) {
      map.flyTo([facility.lat, facility.lng], 16, { duration: 0.65 });
      const marker = markerByIdRef.current.get(facility.id);
      if (marker) {
        marker.openPopup();
      }
    }
  }, []);

  const recenterMap = useCallback(() => {
    if (!coords || !mapInstanceRef.current) return;
    if (radiusCircleRef.current) {
      mapInstanceRef.current.fitBounds(radiusCircleRef.current.getBounds(), {
        padding: [24, 24],
      });
    } else {
      mapInstanceRef.current.flyTo([coords.lat, coords.lng], 14, {
        duration: 0.5,
      });
    }
  }, [coords]);

  return { mapContainerRef, flyToFacility, recenterMap };
}
