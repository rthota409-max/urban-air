import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type {
  AqiStandard,
  OpenMeteoHourlyPoint,
  WaqiData,
} from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import {
  formatPollutantName,
  formatStationTimestamp,
  getDisplayAqi,
  INDIA_NAQI_SCALE_SEGMENTS,
  US_EPA_SCALE_SEGMENTS,
} from '../../utils/aqiAdvisory';
import { computeDeterministicAqiPolicy } from '../../utils/aqiPolicy';
import { Button } from '../ui/Button';
import { AirFlowBackdrop, getAirFlowTheme } from './AirFlowBackdrop';
import { AirStudyScene } from './AirStudyScene';

interface AqiHeroCardProps {
  data: WaqiData;
  sourceMode: 'coordinates' | 'ip' | 'manual' | 'preset';
  profile: UserProfile;
  aqiStandard: AqiStandard;
  hourlyData?: OpenMeteoHourlyPoint[];
  onChangeAqiStandard: (standard: AqiStandard) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function AqiHeroCard({
  data,
  sourceMode,
  profile,
  aqiStandard,
  hourlyData = [],
  onChangeAqiStandard,
  isRefreshing,
  onRefresh,
}: AqiHeroCardProps) {
  const [showRangePopover, setShowRangePopover] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showRangePopover) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setShowRangePopover(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showRangePopover]);

  const displayAqi = getDisplayAqi(data.aqi, aqiStandard);
  const policy = computeDeterministicAqiPolicy(
    displayAqi,
    aqiStandard,
    profile,
    hourlyData
  );
  const category = policy.category;
  const quickActions = policy.quickActions;
  const timestamp = formatStationTimestamp(data.time.iso, data.time.s);
  const theme = getAirFlowTheme(displayAqi, aqiStandard);

  const segments =
    aqiStandard === 'india_naqi'
      ? INDIA_NAQI_SCALE_SEGMENTS
      : US_EPA_SCALE_SEGMENTS;

  const CategoryIcon =
    category.severityLevel === 'good'
      ? CheckCircle2
      : category.severityLevel === 'moderate' ||
          category.severityLevel === 'sensitive'
        ? AlertTriangle
        : ShieldAlert;

  return (
    <section
      id="section-overview"
      className="relative scroll-mt-24 overflow-hidden rounded-[28px] border border-[#E3E3E3] bg-white p-6 sm:p-8"
    >
      {/* Ambient Wind & Wave Background Layer */}
      <AirFlowBackdrop
        aqi={displayAqi}
        standard={aqiStandard}
        isDark={profile.theme === 'dark'}
      />

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* Top Location, Standard Toggle & Refresh Bar */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D3E3FD] px-3 py-1 text-xs font-medium text-[#041E49]">
                <MapPin className="h-3.5 w-3.5 text-[#0B57D0]" />
                {sourceMode === 'preset'
                  ? 'Preset City'
                  : sourceMode === 'manual'
                    ? 'Selected City'
                    : sourceMode === 'coordinates'
                      ? 'Local Station (GPS)'
                      : 'Nearest Station'}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[#444746]">
                <Clock className="h-3.5 w-3.5" />
                {timestamp.label}
              </span>
              {timestamp.isStale3h ? (
                <span className="inline-flex items-center rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-medium text-[#B06000]">
                  Last reading {timestamp.hoursAgo}h ago — live conditions may
                  differ
                </span>
              ) : timestamp.isDelayed ? (
                <span className="inline-flex items-center rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-medium text-[#B06000]">
                  Station reading delayed
                </span>
              ) : null}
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
              className="inline-flex shrink-0 rounded-full border border-[#E3E3E3] bg-[#F0F4F9]/90 p-0.5"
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
                    aria-pressed={active}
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
              className="shrink-0 whitespace-nowrap bg-white/90 px-4 py-1.5 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>
        </div>

        {/* Main AQI Reading, Status Badge & Animated Study Scene */}
        <div className="mt-6 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex flex-col" aria-live="polite">
              <span className="text-xs font-medium uppercase tracking-wider text-[#444746]">
                {aqiStandard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI'}
              </span>
              <span className="mt-1 text-5xl font-semibold tracking-tight text-[#1F1F1F] sm:text-6xl">
                {displayAqi}
              </span>
            </div>

            <div className="space-y-2 sm:border-l sm:border-[#E3E3E3] sm:pl-6">
              <div
                className="relative flex flex-wrap items-center gap-2"
                ref={popoverRef}
              >
                <button
                  type="button"
                  onClick={() => setShowRangePopover((v) => !v)}
                  aria-expanded={showRangePopover}
                  title="Click to view AQI scale ranges"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer ${category.pillBg} ${category.pillText} ${
                    timestamp.isStale3h ? 'opacity-80' : ''
                  }`}
                >
                  <CategoryIcon className="h-3.5 w-3.5" />
                  <span>{category.label}</span>
                  <Info className="h-3 w-3 opacity-75" />
                </button>

                {data.dominentpol && (
                  <span className="inline-flex items-center rounded-full border border-[#E3E3E3] bg-white/85 px-2.5 py-1 text-xs font-medium text-[#444746]">
                    Primary: {formatPollutantName(data.dominentpol)}
                  </span>
                )}

                {/* Subtle Scale Reference Popover */}
                {showRangePopover && (
                  <div className="animate-reveal absolute left-0 top-9 z-30 w-64 rounded-2xl border border-[#E3E3E3] bg-white p-3.5 shadow-sm">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#444746]">
                      {aqiStandard === 'india_naqi'
                        ? 'India NAQI Ranges'
                        : 'US EPA AQI Ranges'}
                    </p>
                    <ul className="space-y-1.5">
                      {segments.map((seg) => (
                        <li
                          key={seg.label}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="flex items-center gap-2 font-medium text-[#1F1F1F]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: seg.color }}
                            />
                            {seg.label}
                          </span>
                          <span className="text-[#444746]">
                            {seg.rangeText}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <p className="max-w-md text-sm leading-snug text-[#444746]">
                {category.description}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <AirStudyScene aqi={displayAqi} standard={aqiStandard} />
          </div>
        </div>

        {/* Deterministic Quick Actions Strip (frosted white over ambient waves) */}
        <div
          className="mt-7 grid grid-cols-2 gap-2.5 border-t pt-5 sm:grid-cols-4"
          style={{ borderColor: theme.borderTint }}
        >
          {quickActions.map((chip) => {
            const valueColor =
              chip.tone === 'good'
                ? 'text-[#137333]'
                : chip.tone === 'caution'
                  ? 'text-[#B06000]'
                  : 'text-[#B3261E]';

            return (
              <div
                key={chip.id}
                className="rounded-2xl border bg-white/80 px-3.5 py-2.5 backdrop-blur-[2px] transition-colors duration-700"
                style={{ borderColor: theme.borderTint }}
              >
                <p className="text-[11px] font-medium text-[#444746]">
                  {chip.label}
                </p>
                <p className={`mt-0.5 text-xs font-semibold ${valueColor}`}>
                  {chip.value}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
