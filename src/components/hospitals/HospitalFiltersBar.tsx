import { LocateFixed, ShieldAlert } from 'lucide-react';
import type { MedicalCategoryFilter, RadiusKm } from '../../types/hospital';

const FILTER_OPTIONS: ReadonlyArray<{
  value: MedicalCategoryFilter;
  label: string;
}> = [
  { value: 'all', label: 'All' },
  { value: 'hospital', label: 'Hospitals' },
  { value: 'clinic', label: 'Clinics' },
];

const RADIUS_OPTIONS: readonly RadiusKm[] = [3, 5, 10];

interface HospitalFiltersBarProps {
  activeCityName?: string;
  isLoadingPlaces: boolean;
  facilityCount: number;
  filter: MedicalCategoryFilter;
  onSelectFilter: (filter: MedicalCategoryFilter) => void;
  radiusKm: RadiusKm;
  onSelectRadius: (km: RadiusKm) => void;
  boostGeneral: boolean;
  onToggleBoostGeneral: () => void;
  onRecenter: () => void;
  onEmergencyShortcut: () => void;
}

/** Top control bar for filtering nearby hospitals/clinics, radius, and emergency triage. */
export function HospitalFiltersBar({
  activeCityName,
  isLoadingPlaces,
  facilityCount,
  filter,
  onSelectFilter,
  radiusKm,
  onSelectRadius,
  boostGeneral,
  onToggleBoostGeneral,
  onRecenter,
  onEmergencyShortcut,
}: HospitalFiltersBarProps) {
  return (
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
            {isLoadingPlaces ? '...' : `${facilityCount} found`}
          </span>
        </div>

        <button
          type="button"
          onClick={onRecenter}
          title="Recenter map to your location"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E3E3E3] bg-white px-3 py-1 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#F0F4F9] cursor-pointer"
        >
          <LocateFixed className="h-3.5 w-3.5" />
          Recenter
        </button>
      </div>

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
                onClick={() => onSelectFilter(opt.value)}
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
          onClick={onEmergencyShortcut}
          className="inline-flex items-center gap-1 rounded-full border border-[#FCE8E6] bg-[#FCE8E6] px-3 py-1 text-xs font-medium text-[#B3261E] transition-colors hover:bg-[#F9DEDC] cursor-pointer"
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          Trouble breathing?
        </button>
      </div>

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
                onClick={() => onSelectRadius(km)}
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
          onClick={onToggleBoostGeneral}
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
  );
}
