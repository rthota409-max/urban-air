import { ExternalLink, Phone, ShieldAlert, X } from 'lucide-react';
import {
  buildHospitalDirectionsUrl,
  formatDistance,
} from '../../services/geoapifyService';
import type { MedicalFacility } from '../../types/hospital';

interface HospitalEmergencyPanelProps {
  nearestEmergencyHospital: MedicalFacility | null;
  activeCityName?: string;
  onClose: () => void;
}

/** Immediate breathing-assistance banner with 108/112 helplines and nearest hospital link. */
export function HospitalEmergencyPanel({
  nearestEmergencyHospital,
  activeCityName,
  onClose,
}: HospitalEmergencyPanelProps) {
  return (
    <div className="border-b border-[#FCE8E6] bg-[#FCE8E6]/65 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#B3261E]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>Immediate Breathing Assistance</span>
        </div>
        <button
          type="button"
          onClick={onClose}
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
            {formatDistance(nearestEmergencyHospital.distanceMeters)} away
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
  );
}
