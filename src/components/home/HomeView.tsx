import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Hospital,
  MessageSquare,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  buildDeterministicFallbackAdvisory,
  computeProfileHash,
  generateAiAdvisory,
  getCachedAiAdvisory,
  type CachedAiAdvisory,
} from '../../services/geminiAdvisoryService';
import { fetchOpenMeteoHourly } from '../../services/openMeteoService';
import { fetchCurrentAqi } from '../../services/waqiService';
import type {
  AqiFetchResult,
  AqiStandard,
  OpenMeteoData,
} from '../../types/aqi';
import type { MedicalFacility } from '../../types/hospital';
import type { UserProfile } from '../../types/profile';
import { getDisplayAqi, hasHighRiskCondition } from '../../utils/aqiAdvisory';
import { getBestVentilationWindow } from '../../utils/aqiPolicy';
import { AiAdvisoryCard } from '../aqi/AiAdvisoryCard';
import { AiChatCard } from '../aqi/AiChatCard';
import { AqiHeroCard } from '../aqi/AqiHeroCard';
import { AtmosphereMetrics } from '../aqi/AtmosphereMetrics';
import { ForecastSection } from '../aqi/ForecastSection';
import { HourlyTrendCard } from '../aqi/HourlyTrendCard';
import { PollutantBreakdown } from '../aqi/PollutantBreakdown';
import { NearbyHospitalsSection } from '../hospitals/NearbyHospitalsSection';
import type { AppSectionTab } from '../layout/Header';
import { RoutineImpactView } from '../routine/RoutineImpactView';
import { Button } from '../ui/Button';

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

const POLL_INTERVAL_MS = 5 * 60 * 1000;

export function HomeView({
  profile,
  activeTab,
  slideDirection,
  onSelectTab,
  onTogglePurifier,
  onResolvedLocationMeta,
  onHeaderSummaryChange,
}: HomeViewProps) {
  const [result, setResult] = useState<AqiFetchResult | null>(null);
  const [openMeteo, setOpenMeteo] = useState<OpenMeteoData | null>(null);
  const [aqiStandard, setAqiStandard] = useState<AqiStandard>('us_epa');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [aiAdvisory, setAiAdvisory] = useState<CachedAiAdvisory | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [nearestHospital, setNearestHospital] =
    useState<MedicalFacility | null>(null);
  const [emergencyTriggerCount, setEmergencyTriggerCount] = useState(0);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const lastSyncedProfileHashRef = useRef<string>(computeProfileHash(profile));
  const aiRequestIdRef = useRef<number>(0);
  const firstName = profile.fullName.trim().split(/\s+/)[0] || profile.fullName;

  const displayAqi = result ? getDisplayAqi(result.data.aqi, aqiStandard) : '-';

  const bestWindow = useMemo(
    () =>
      openMeteo
        ? getBestVentilationWindow(openMeteo.hourly, displayAqi, aqiStandard)
        : null,
    [openMeteo, displayAqi, aqiStandard]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  // Load WAQI + Open-Meteo when location changes
  const loadAqi = useCallback(
    async (isManualRefresh = false, signal?: AbortSignal) => {
      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const fetched = await fetchCurrentAqi(profile.location, signal);
        setResult(fetched);

        const [stationLat, stationLng] = fetched.data.city.geo ?? [];
        const resolvedLat =
          profile.location.coordinates?.latitude ?? stationLat;
        const resolvedLng =
          profile.location.coordinates?.longitude ?? stationLng;

        if (
          typeof stationLat === 'number' &&
          typeof stationLng === 'number' &&
          onResolvedLocationMeta
        ) {
          const shortCity =
            fetched.data.city.name.split(',')[0]?.trim() ||
            fetched.data.city.name;
          onResolvedLocationMeta({
            city: profile.location.city || shortCity,
            stationName: fetched.data.city.name,
            lat: resolvedLat,
            lng: resolvedLng,
          });
        }

        if (
          typeof resolvedLat === 'number' &&
          typeof resolvedLng === 'number'
        ) {
          fetchOpenMeteoHourly(resolvedLat, resolvedLng, signal)
            .then(setOpenMeteo)
            .catch(() => {});
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load live air quality data.'
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [profile.location, onResolvedLocationMeta]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAqi(false, controller.signal);
    return () => controller.abort();
  }, [loadAqi]);

  useEffect(() => {
    if (profile.location.preference !== 'always') return;
    const timer = window.setInterval(() => {
      void loadAqi(true);
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [profile.location.preference, loadAqi]);

  // Profile-sync & AQI-sync effect for AI Suggestions with monotonic request ID
  const runAiSync = useCallback(
    async (
      targetProfile: UserProfile,
      aqiData: AqiFetchResult['data'],
      standard: AqiStandard,
      windowInfo: OpenMeteoData['bestWindow'],
      force = false,
      signal?: AbortSignal
    ) => {
      if (typeof aqiData.aqi !== 'number') return;

      const requestId = ++aiRequestIdRef.current;

      const cached = force
        ? null
        : getCachedAiAdvisory(targetProfile, aqiData.aqi, standard);
      if (cached) {
        if (requestId === aiRequestIdRef.current) {
          setAiAdvisory(cached);
          setAiError(null);
          setIsAiLoading(false);
        }
        return;
      }

      setAiAdvisory(null);
      setIsAiLoading(true);
      setAiError(null);

      try {
        const fresh = await generateAiAdvisory(
          aqiData,
          targetProfile,
          standard,
          windowInfo,
          signal
        );
        if (requestId === aiRequestIdRef.current) {
          setAiAdvisory(fresh);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        // On timeout or rate-limit, smoothly display deterministic profile-aware summary
        if (requestId === aiRequestIdRef.current) {
          setAiAdvisory(
            buildDeterministicFallbackAdvisory(
              aqiData,
              targetProfile,
              standard,
              windowInfo
            )
          );
          setAiError(null);
        }
      } finally {
        if (requestId === aiRequestIdRef.current) {
          setIsAiLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!result) return;
    const currentHash = computeProfileHash(profile);
    if (currentHash !== lastSyncedProfileHashRef.current) {
      lastSyncedProfileHashRef.current = currentHash;
      setAiAdvisory(null);
    }

    const controller = new AbortController();
    void runAiSync(
      profile,
      result.data,
      aqiStandard,
      bestWindow,
      false,
      controller.signal
    );
    return () => controller.abort();
  }, [profile, result, aqiStandard, bestWindow, runAiSync]);

  useEffect(() => {
    if (!onHeaderSummaryChange || !result) return;
    const cityShort =
      result.data.city.name.split(',')[0]?.trim() || result.data.city.name;
    onHeaderSummaryChange({
      city: cityShort,
      aqi: getDisplayAqi(result.data.aqi, aqiStandard),
    });
  }, [result, aqiStandard, onHeaderSummaryChange]);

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
              <AiChatCard
                aqiData={result.data}
                profile={profile}
                aqiStandard={aqiStandard}
                bestWindow={bestWindow}
                nearestHospital={nearestHospital}
              />
            )}

            {activeTab === 'forecast' && (
              <>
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
              </>
            )}

            {activeTab === 'routine' && (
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
            )}

            {activeTab === 'hospitals' && (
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
