import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type { AqiStandard, WaqiData } from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import {
  formatPollutantName,
  formatStationTimestamp,
  getAqiCategory,
  getDeterministicQuickActions,
  getDisplayAqi,
} from '../../utils/aqiAdvisory';
import { Button } from '../ui/Button';

interface AqiHeroCardProps {
  data: WaqiData;
  sourceMode: 'coordinates' | 'ip' | 'manual';
  profile: UserProfile;
  aqiStandard: AqiStandard;
  onChangeAqiStandard: (standard: AqiStandard) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function AqiHeroCard({
  data,
  sourceMode,
  profile,
  aqiStandard,
  onChangeAqiStandard,
  isRefreshing,
  onRefresh,
}: AqiHeroCardProps) {
  const displayAqi = getDisplayAqi(data.aqi, aqiStandard);
  const category = getAqiCategory(displayAqi, aqiStandard);
  const quickActions = getDeterministicQuickActions(data.aqi, profile);
  const timestamp = formatStationTimestamp(data.time.iso, data.time.s);

  const numericAqi = typeof displayAqi === 'number' ? displayAqi : 0;
  const maxScale = aqiStandard === 'india_naqi' ? 400 : 300;
  const markerPercent = Math.min(Math.max((numericAqi / maxScale) * 100, 2), 98);

  const CategoryIcon =
    category.severityLevel === 'good'
      ? CheckCircle2
      : category.severityLevel === 'moderate' || category.severityLevel === 'sensitive'
        ? AlertTriangle
        : ShieldAlert;

  return (
    <section
      id="section-overview"
      className="scroll-mt-24 rounded-[28px] border border-[#E3E3E3] bg-white p-6 sm:p-8"
    >
      {/* Top Location, Standard Toggle & Refresh Bar */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D3E3FD] px-3 py-1 text-xs font-medium text-[#041E49]">
              <MapPin className="h-3.5 w-3.5 text-[#0B57D0]" />
              {sourceMode === 'manual'
                ? 'Selected City'
                : sourceMode === 'coordinates'
                  ? 'Local Station (GPS)'
                  : 'Nearest Station'}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-[#444746]">
              <Clock className="h-3.5 w-3.5" />
              {timestamp.label}
            </span>
            {timestamp.isDelayed && (
              <span className="inline-flex items-center rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-medium text-[#B06000]">
                Station reading delayed
              </span>
            )}
          </div>
          <h1 className="text-xl font-medium tracking-[-0.01em] text-[#1F1F1F] sm:text-2xl">
            {data.city.name}
          </h1>
        </div>

        <div className="flex shrink-0 flex-nowrap items-center gap-2 self-start">
          {/* Segmented Toggle: US EPA AQI | India NAQI */}
          <div
            role="group"
            aria-label="AQI Scale Standard"
            className="inline-flex shrink-0 rounded-full border border-[#E3E3E3] bg-[#F0F4F9] p-0.5"
          >
            {(
              [
                { value: 'us_epa', label: 'US EPA AQI' },
                { value: 'india_naqi', label: 'India NAQI' },
              ] as const
            ).map((opt) => {
              const active = aqiStandard === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeAqiStandard(opt.value)}
                  className={[
                    'whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                    active
                      ? 'bg-[#FFFFFF] text-[#0B57D0] border border-[#E3E3E3]'
                      : 'text-[#444746] hover:text-[#1F1F1F]',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Button
            variant="outlined"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="shrink-0 whitespace-nowrap px-4 py-1.5 text-xs"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Main AQI Reading & Scale */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        <div className="flex items-center gap-5 lg:col-span-6">
          <div className="flex flex-col">
            <span className="text-xs font-medium uppercase tracking-wider text-[#444746]">
              {aqiStandard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI'}
            </span>
            <span className="mt-1 text-5xl font-semibold tracking-tight text-[#1F1F1F] sm:text-6xl">
              {displayAqi}
            </span>
          </div>

          <div className="space-y-2 border-l border-[#E3E3E3] pl-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${category.pillBg} ${category.pillText}`}
              >
                <CategoryIcon className="h-3.5 w-3.5" />
                {category.label}
              </span>
              {data.dominentpol && (
                <span className="inline-flex items-center rounded-full border border-[#E3E3E3] bg-[#F8FAFD] px-2.5 py-1 text-xs font-medium text-[#444746]">
                  Primary: {formatPollutantName(data.dominentpol)}
                </span>
              )}
            </div>
            <p className="text-sm leading-snug text-[#444746]">
              {category.description}
            </p>
          </div>
        </div>

        {/* Clean Linear AQI Scale */}
        <div className="lg:col-span-6">
          <div className="space-y-2">
            <div className="flex justify-between text-[11px] font-medium text-[#444746]">
              {aqiStandard === 'india_naqi' ? (
                <>
                  <span>0 Good</span>
                  <span>50</span>
                  <span>100</span>
                  <span>200</span>
                  <span>300</span>
                  <span>400+</span>
                </>
              ) : (
                <>
                  <span>0 Good</span>
                  <span>50</span>
                  <span>100</span>
                  <span>150</span>
                  <span>200</span>
                  <span>300+</span>
                </>
              )}
            </div>
            <div className="relative h-2.5 w-full overflow-visible rounded-full bg-[#F0F4F9]">
              <div className="grid h-full w-full grid-cols-6 overflow-hidden rounded-full">
                <div className="bg-[#1E8E3E]" />
                <div className="bg-[#F9AB00]" />
                <div className="bg-[#E37400]" />
                <div className="bg-[#D93025]" />
                <div className="bg-[#A50E0E]" />
                <div className="bg-[#680000]" />
              </div>
              {typeof data.aqi === 'number' && (
                <div
                  aria-hidden="true"
                  className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#1F1F1F]"
                  style={{ left: `${markerPercent}%` }}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Deterministic Quick Actions Strip (renders in 0ms) */}
      <div className="mt-6 grid grid-cols-2 gap-2.5 border-t border-[#E3E3E3] pt-5 sm:grid-cols-4">
        {quickActions.map((chip) => {
          const toneStyle =
            chip.tone === 'good'
              ? 'border-[#E3E3E3] bg-[#E6F4EA]/55 text-[#137333]'
              : chip.tone === 'caution'
                ? 'border-[#E3E3E3] bg-[#FEF7E0]/75 text-[#B06000]'
                : 'border-[#FCE8E6] bg-[#FCE8E6] text-[#B3261E]';

          return (
            <div
              key={chip.id}
              className={`rounded-2xl border px-3.5 py-2.5 ${toneStyle}`}
            >
              <p className="text-[11px] font-medium text-[#444746]">
                {chip.label}
              </p>
              <p className="mt-0.5 text-xs font-semibold">{chip.value}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
