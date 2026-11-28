import L from 'leaflet';
import {
  buildHospitalDirectionsUrl,
  formatDistance,
} from '../../services/geoapifyService';
import type { MedicalFacility } from '../../types/hospital';

/** Creates the pulsing blue Leaflet icon representing the user's current position. */
export function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        <span class="ua-user-pulse" style="position:absolute;width:22px;height:22px;border-radius:9999px;background:rgba(11,87,208,0.28);"></span>
        <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:#0B57D0;border:2.5px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.28);"></span>
      </div>
    `,
  });
}

/** Creates the medical cross pin icon for a hospital or clinic marker. */
export function createMedicalPinIcon(selected: boolean): L.DivIcon {
  const scale = selected ? 1.2 : 1;
  const width = 32;
  const height = 40;
  return L.divIcon({
    className: '',
    iconSize: [width, height],
    iconAnchor: [width / 2, height - 2],
    popupAnchor: [0, -height + 6],
    html: `
      <div style="transform:scale(${scale});transform-origin:bottom center;transition:transform 150ms ease;">
        <svg width="${width}" height="${height}" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 1C8.268 1 2 7.268 2 15C2 25.5 16 39 16 39C16 39 30 25.5 30 15C30 7.268 23.732 1 16 1Z" fill="#D93025" stroke="#FFFFFF" stroke-width="2"/>
          <path d="M14.2 9.5H17.8V13.2H21.5V16.8H17.8V20.5H14.2V16.8H10.5V13.2H14.2V9.5Z" fill="#FFFFFF"/>
        </svg>
      </div>
    `,
  });
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** Builds safe HTML for a medical facility Leaflet popup with a Google Maps directions link. */
export function buildPopupHtml(
  facility: MedicalFacility,
  activeCityName?: string
): string {
  const distance = formatDistance(facility.distanceMeters);
  const directionsUrl = buildHospitalDirectionsUrl(facility, activeCityName);
  return `
    <div style="min-width:190px;max-width:240px;padding:4px 2px;font-family:Inter,Roboto,sans-serif;">
      <div style="font-size:13px;font-weight:600;color:#1F1F1F;line-height:1.3;">${escapeHtml(facility.name)}</div>
      <div style="margin-top:4px;font-size:11px;color:#444746;">
        ${escapeHtml(facility.type)}${distance ? ` · ${escapeHtml(distance)} away` : ''}
      </div>
      ${
        facility.address
          ? `<div style="margin-top:5px;font-size:11px;color:#444746;line-height:1.35;">${escapeHtml(facility.address)}</div>`
          : ''
      }
      <div style="margin-top:8px;">
        <a href="${directionsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#0B57D0;color:#FFFFFF;text-decoration:none;font-size:11px;font-weight:500;padding:5px 12px;border-radius:9999px;">
          Directions
        </a>
      </div>
    </div>
  `;
}

/**
 * Slightly offsets tightly overlapping markers so dense urban clusters remain clickable.
 */
export function spreadOverlappingCoordinates(
  facilities: MedicalFacility[]
): Map<string, [number, number]> {
  const buckets = new Map<string, MedicalFacility[]>();
  for (const f of facilities) {
    const key = `${f.lat.toFixed(3)}|${f.lng.toFixed(3)}`;
    const group = buckets.get(key) ?? [];
    group.push(f);
    buckets.set(key, group);
  }

  const coordsMap = new Map<string, [number, number]>();
  for (const group of buckets.values()) {
    if (group.length === 1) {
      coordsMap.set(group[0].id, [group[0].lat, group[0].lng]);
      continue;
    }
    const radiusOffset = 0.00028;
    group.forEach((item, idx) => {
      const angle = (2 * Math.PI * idx) / group.length;
      coordsMap.set(item.id, [
        item.lat + radiusOffset * Math.sin(angle),
        item.lng + radiusOffset * Math.cos(angle),
      ]);
    });
  }
  return coordsMap;
}
