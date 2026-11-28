import { Clock, ExternalLink, MapPin, Phone } from 'lucide-react';
import {
  buildHospitalDirectionsUrl,
  formatDistance,
} from '../../services/geoapifyService';
import type { MedicalFacility } from '../../types/hospital';

interface HospitalCardProps {
  facility: MedicalFacility;
  activeCityName?: string;
  isSelected: boolean;
  onSelect: (facility: MedicalFacility) => void;
  cardRef?: (el: HTMLDivElement | null) => void;
}

export function HospitalCard({
  facility,
  activeCityName,
  isSelected,
  onSelect,
  cardRef,
}: HospitalCardProps) {
  const distanceLabel = formatDistance(facility.distanceMeters);
  const directionsUrl = buildHospitalDirectionsUrl(facility, activeCityName);
  const isHospital = facility.type === 'Hospital';

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(facility)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(facility);
        }
      }}
      className={[
        'rounded-2xl border p-4 text-left transition-colors duration-150 cursor-pointer',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]',
        isSelected
          ? 'border-[#0B57D0] bg-[#F0F4F9]'
          : 'border-[#E3E3E3] bg-white hover:bg-[#F8FAFD]',
      ].join(' ')}
    >
      {/* Name + Type Badge + Distance */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="text-sm font-semibold leading-snug text-[#1F1F1F]">
            {facility.name}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={[
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                isHospital
                  ? 'bg-[#FCE8E6] text-[#A50E0E]'
                  : 'bg-[#E8F0FE] text-[#0B57D0]',
              ].join(' ')}
            >
              {facility.type}
            </span>
            {distanceLabel && (
              <span className="inline-flex items-center rounded-full border border-[#E3E3E3] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#444746]">
                {distanceLabel} away
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Address */}
      {facility.address && (
        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#444746]">
          {facility.address}
        </p>
      )}

      {/* Optional Phone / Opening Hours */}
      {(facility.phone || facility.openingHours) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#444746]">
          {facility.phone && (
            <a
              href={`tel:${facility.phone}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-[#0B57D0] hover:underline"
            >
              <Phone className="h-3 w-3 shrink-0" />
              <span>{facility.phone}</span>
            </a>
          )}
          {facility.openingHours && (
            <span className="inline-flex items-center gap-1 truncate max-w-full">
              <Clock className="h-3 w-3 shrink-0 text-[#444746]" />
              <span className="truncate">{facility.openingHours}</span>
            </span>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-3.5 flex items-center gap-2">
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0B57D0] px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#0842A0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
        >
          Directions
          <ExternalLink className="h-3 w-3" />
        </a>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(facility);
          }}
          className="inline-flex items-center gap-1 rounded-full border border-[#E3E3E3] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#D3E3FD]/40 cursor-pointer"
        >
          <MapPin className="h-3 w-3" />
          View on Map
        </button>
      </div>
    </div>
  );
}
