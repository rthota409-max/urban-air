import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Hospital,
  MessageSquare,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAirQualityData } from '../../hooks/useAirQualityData';
import type { MedicalFacility } from '../../types/hospital';
import type { UserProfile } from '../../types/profile';
import { hasHighRiskCondition } from '../../utils/aqiAdvisory';
import { AiAdvisoryCard } from '../aqi/AiAdvisoryCard';
import { AqiHeroCard } from '../aqi/AqiHeroCard';
import { AtmosphereMetrics } from '../aqi/AtmosphereMetrics';
import type { AppSectionTab } from '../layout/Header';
import { Button } from '../ui/Button';

const AiChatCard = lazy(() =>
  import('../aqi/AiChatCard').then((m) => ({ default: m.AiChatCard }))
);
const ForecastSection = lazy(() =>
  import('../aqi/ForecastSection').then((m) => ({ default: m.ForecastSection }))
);
const HourlyTrendCard = lazy(() =>
  import('../aqi/HourlyTrendCard').then((m) => ({ default: m.HourlyTrendCard }))
);
const PollutantBreakdown = lazy(() =>
  import('../aqi/PollutantBreakdown').then((m) => ({
    default: m.PollutantBreakdown,
  }))
);
const RoutineImpactView = lazy(() =>
  import('../routine/RoutineImpactView').then((m) => ({
    default: m.RoutineImpactView,
  }))
);
const NearbyHospitalsSection = lazy(() =>
  import('../hospitals/NearbyHospitalsSection').then((m) => ({
    default: m.NearbyHospitalsSection,
  }))
);

function TabFallback() {
  return (
    <div className="h-56 animate-pulse rounded-3xl border border-[#E3E3E3] bg-white p-8" />
  );
}

interface HomeViewProps {
  profile: UserProfile;
  activeTab: AppSectionTab;
  slideDirection: 'left' | 'right';
  onSelectTab: (tab: AppSectionTab) => void;
  onTogglePurifier?: (hasPurifier: boolean) => void;
  onResolvedLocationMeta?: (meta: {
    city: string;
    stationName: string;
    lat: number;
    lng: number;
  }) => void;
  onHeaderSummaryChange?: (summary: {
    city: string;
    aqi: number | '-';
  }) => void;
}

export function HomeView({
  profile,
  activeTab,
  slideDirection,
  onSelectTab,
  onTogglePurifier,
  onResolvedLocationMeta,
  onHeaderSummaryChange,
}: HomeViewProps) {
  const {
    result,
    openMeteo,
    aqiStandard,
    setAqiStandard,
    isLoading,
    isRefreshing,
    error,
    aiAdvisory,
    isAiLoading,
    aiError,
    displayAqi,
    bestWindow,
    loadAqi,
    runAiSync,
  } = useAirQualityData({
    profile,
    onResolvedLocationMeta,
    onHeaderSummaryChange,
  });

  const [nearestHospital, setNearestHospital] =
    useState<MedicalFacility | null>(null);
  const [emergencyTriggerCount, setEmergencyTriggerCount] = useState(0);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const firstName = profile.fullName.trim().split(/\s+/)[0] || profile.fullName;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  const emergencyThreshold = aqiStandard === 'india_naqi' ? 201 : 151;
  const showEmergencyBanner =
    !bannerDismissed &&
    result !== null &&
    typeof displayAqi === 'number' &&
    displayAqi >= emergencyThreshold &&
    hasHighRiskCondition(profile);

  const resolvedLat =
    profile.location.coordinates?.latitude ?? result?.data.city.geo?.[0];
  const resolvedLng =
    profile.location.coordinates?.longitude ?? result?.data.city.geo?.[1];

  const heroSourceMode =
    profile.location.sourceMode === 'preset'
      ? 'preset'
      : profile.location.sourceMode === 'manual'
        ? 'manual'
        : (result?.sourceMode ?? 'ip');

  const slideAnimClass =
    slideDirection === 'right' ? 'animate-slide-right' : 'animate-slide-left';

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={[
        'mx-auto overflow-x-hidden px-3 sm:px-6',
        activeTab === 'assistant'
          ? 'max-w-6xl py-3 sm:py-4'
          : 'max-w-5xl py-6 sm:py-8',
      ].join(' ')}
    >
      {isLoading && !result ? (
        <div className="space-y-5">
          <div className="h-56 animate-pulse rounded-[28px] border border-[#E3E3E3] bg-white p-8" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-[22px] border border-[#E3E3E3] bg-white"
              />
            ))}
          </div>
          <div className="h-56 animate-pulse rounded-3xl border border-[#E3E3E3] bg-white" />
        </div>
      ) : error && !result ? (
        <section className="mx-auto max-w-lg rounded-[28px] border border-[#E3E3E3] bg-white p-8 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#FCE8E6] text-[#B3261E]">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-medium text-[#1F1F1F]">
            Could not fetch air quality
          </h2>
          <p className="mt-1.5 text-sm text-[#444746]">{error}</p>
          <div className="mt-5 flex justify-center">
            <Button variant="primary" onClick={() => void loadAqi(false)}>
              Try Again
            </Button>
          </div>
        </section>
      ) : result ? (
        <div className="space-y-5">
          {showEmergencyBanner && (
            <div
              role="alert"
              className="animate-reveal flex flex-col justify-between gap-3 rounded-2xl border border-[#F2B8B5] bg-[#FCE8E6] p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B3261E]" />
                <div>
                  <p className="text-sm font-semibold text-[#8C1D18]">
                    High Air Pollution Alert (
                    {aqiStandard === 'india_naqi' ? 'NAQI' : 'AQI'} {displayAqi}
                    )
                  </p>
                  <p className="text-xs text-[#410E0B]">
                    Based on your respiratory/cardiovascular profile, stay
                    indoors with a well-fitted N95 mask if going out. If you
                    feel chest pain or shortness of breath, seek care
                    immediately.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    setEmergencyTriggerCount((c) => c + 1);
                    onSelectTab('hospitals');
                  }}
                  className="whitespace-nowrap rounded-full bg-[#B3261E] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#8C1D18] cursor-pointer"
                >
                  Nearest Hospital
                </button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  aria-label="Dismiss emergency alert"
                  className="rounded-full p-1 text-[#8C1D18] hover:bg-white/50 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Animated Slide Container */}
          <div key={activeTab} className={`space-y-5 ${slideAnimClass}`}>
            {activeTab === 'overview' && (
              <>
                <AqiHeroCard
                  data={result.data}
                  sourceMode={heroSourceMode}
                  profile={profile}
                  aqiStandard={aqiStandard}
                  hourlyData={openMeteo?.hourly}
                  onChangeAqiStandard={setAqiStandard}
                  isRefreshing={isRefreshing}
                  onRefresh={() => void loadAqi(true)}
                />

                <AtmosphereMetrics
                  iaqi={result.data.iaqi}
                  openMeteoWind={openMeteo?.currentWindSpeed}
                  openMeteoUv={openMeteo?.currentUvIndex}
                />

                <AiAdvisoryCard
                  cached={aiAdvisory}
                  isLoading={isAiLoading}
                  error={aiError}
                  firstName={firstName}
                  onRegenerate={() =>
                    void runAiSync(
                      profile,
                      result.data,
                      aqiStandard,
                      bestWindow,
                      true
                    )
                  }
                />

                {/* Slide Quick-Jump Cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => onSelectTab('assistant')}
                    className="group flex items-center justify-between rounded-2xl border border-[#E3E3E3] bg-white p-4 text-left transition-colors hover:border-[#0B57D0] hover:bg-[#F8FAFD] cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
                        <MessageSquare className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#1F1F1F]">
                          Ask Urban Air
                        </p>
                        <p className="text-xs text-[#444746]">
                          Chat about travel, food &amp; routine
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#444746] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0B57D0]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectTab('forecast')}
                    className="group flex items-center justify-between rounded-2xl border border-[#E3E3E3] bg-white p-4 text-left transition-colors hover:border-[#0B57D0] hover:bg-[#F8FAFD] cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
                        <Activity className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#1F1F1F]">
                          Forecast &amp; Pollutants
                        </p>
                        <p className="text-xs text-[#444746]">
                          Hourly trend &amp; WHO safe limits
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#444746] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0B57D0]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectTab('hospitals')}
                    className="group flex items-center justify-between rounded-2xl border border-[#E3E3E3] bg-white p-4 text-left transition-colors hover:border-[#0B57D0] hover:bg-[#F8FAFD] cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FCE8E6] text-[#B3261E]">
                        <Hospital className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#1F1F1F]">
                          Nearby Medical Care
                        </p>
                        <p className="text-xs text-[#444746]">
                          Interactive hospital map &amp; routes
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#444746] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0B57D0]" />
                  </button>
                </div>
              </>
            )}

            {activeTab === 'assistant' && (
              <Suspense fallback={<TabFallback />}>
                <AiChatCard
                  aqiData={result.data}
                  profile={profile}
                  aqiStandard={aqiStandard}
                  bestWindow={bestWindow}
                  nearestHospital={nearestHospital}
                />
              </Suspense>
            )}

            {activeTab === 'forecast' && (
              <Suspense fallback={<TabFallback />}>
                <HourlyTrendCard
                  openMeteo={openMeteo}
                  aqiStandard={aqiStandard}
                  bestWindow={bestWindow}
                />

                <PollutantBreakdown
                  iaqi={result.data.iaqi}
                  dominantPollutant={result.data.dominentpol}
                />

                <ForecastSection
                  pm25Forecast={result.data.forecast?.daily?.pm25}
                  openMeteo={openMeteo}
                  aqiStandard={aqiStandard}
                />
              </Suspense>
            )}

            {activeTab === 'routine' && (
              <Suspense fallback={<TabFallback />}>
                <RoutineImpactView
                  profile={profile}
                  aqiData={result.data}
                  aqiStandard={aqiStandard}
                  bestWindow={bestWindow}
                  currentOpenMeteoPm25={
                    openMeteo?.hourly.find(
                      (p) => p.hour24 === new Date().getHours()
                    )?.pm25 ?? null
                  }
                  onTogglePurifier={onTogglePurifier}
                />
              </Suspense>
            )}

            {activeTab === 'hospitals' && (
              <Suspense fallback={<TabFallback />}>
                <NearbyHospitalsSection
                  userLat={resolvedLat}
                  userLng={resolvedLng}
                  activeCityName={
                    profile.location.city ||
                    result.data.city.name.split(',')[0]?.trim() ||
                    result.data.city.name
                  }
                  isActiveTab={activeTab === 'hospitals'}
                  hasHighRiskCondition={hasHighRiskCondition(profile)}
                  emergencyTriggerCount={emergencyTriggerCount}
                  onNearestHospitalChange={setNearestHospital}
                />
              </Suspense>
            )}
          </div>

          {activeTab !== 'assistant' && result.data.attributions.length > 0 && (
            <footer className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1 text-xs text-[#444746]">
              <span>
                Data provided by{' '}
                {result.data.attributions.map((attr, index) => (
                  <span key={attr.name}>
                    {index > 0 && ' · '}
                    <a
                      href={attr.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#0B57D0] hover:underline"
                    >
                      {attr.name}
                    </a>
                  </span>
                ))}
              </span>
              <a
                href={result.data.city.url}
                target="_blank"
                rel="noreferrer"
                className="text-[#0B57D0] hover:underline"
              >
                Station details
              </a>
            </footer>
          )}
        </div>
      ) : null}
    </main>
  );
}
