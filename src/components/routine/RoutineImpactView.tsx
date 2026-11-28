import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Fan,
  Home,
  Leaf,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  BRIEF_LANGUAGE_OPTIONS,
  buildDeterministicBriefFallback,
  buildDeterministicImpactBullets,
  generateDirectImpactExplanation,
  generateFamilyCommunityBrief,
  type BriefLanguage,
} from '../../services/routineAiService';
import type { AqiStandard, BestOutdoorWindow, WaqiData } from '../../types/aqi';
import type { UserProfile } from '../../types/profile';
import {
  buildSmartVentilationGuidance,
  calculateCommunityImpact,
  calculatePersonalImpact,
  getInitialRoutineSwaps,
  HOME_AUDIT_HACKS,
  ROUTINE_SWAP_OPTIONS,
  saveRoutineSwaps,
  usAqiToPm25Ug,
  type HomeAuditSourceId,
  type RoutineSwapId,
  type RoutineSwapsState,
} from '../../utils/routineImpact';
import { Button } from '../ui/Button';

interface RoutineImpactViewProps {
  profile: UserProfile;
  aqiData: WaqiData;
  aqiStandard: AqiStandard;
  bestWindow: BestOutdoorWindow | null;
  currentOpenMeteoPm25?: number | null;
  onTogglePurifier?: (hasPurifier: boolean) => void;
}

function renderWhatsAppPreview(text: string): ReactNode[] {
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <strong key={idx} className="font-semibold text-[#1F1F1F]">
          {part.slice(1, -1)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function preprocessSpeechText(raw: string): string {
  return raw
    .replace(/µg\/m³/g, 'micrograms per cubic meter')
    .replace(/\*/g, '')
    .replace(/\bAQI\b/g, 'A Q I')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[\uFE00-\uFE0F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function RoutineImpactView({
  profile,
  aqiData,
  aqiStandard,
  bestWindow,
  currentOpenMeteoPm25,
  onTogglePurifier,
}: RoutineImpactViewProps) {
  const [swaps, setSwaps] = useState<RoutineSwapsState>(() =>
    getInitialRoutineSwaps(profile)
  );
  const [families, setFamilies] = useState<number>(120);
  const [hasPurifier, setHasPurifier] = useState<boolean>(
    profile.hasAirPurifier === 'Yes'
  );

  // Sync purifier state if profile changes
  useEffect(() => {
    setHasPurifier(profile.hasAirPurifier === 'Yes');
  }, [profile.hasAirPurifier]);

  // Section A: AI Direct Impact Explainer state
  const [impactBullets, setImpactBullets] = useState<string[] | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [explainStale, setExplainStale] = useState(false);

  // Section B: Home Audit chips
  const [selectedAuditIds, setSelectedAuditIds] = useState<HomeAuditSourceId[]>(
    ['gas_tadka', 'dry_broom']
  );

  // Section C: Family / RWA Brief & Audio
  const [briefLanguage, setBriefLanguage] = useState<BriefLanguage>('English');
  const [briefText, setBriefText] = useState<string | null>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [briefStale, setBriefStale] = useState(false);
  const [copiedBrief, setCopiedBrief] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Load speechSynthesis voices safely
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const updateVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };
    updateVoices();
    window.speechSynthesis.addEventListener('voiceschanged', updateVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', updateVoices);
      window.speechSynthesis.cancel();
    };
  }, []);

  // Mark AI explanation stale when toggles, slider, or city change
  useEffect(() => {
    if (impactBullets) {
      setExplainStale(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swaps, families, aqiData.city.name, hasPurifier]);

  // Mark brief stale and cancel speech when city or language changes
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setVoiceWarning(null);
    if (briefText) {
      setBriefStale(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aqiData.city.name, briefLanguage]);

  const ambientPm25Ug = useMemo(() => {
    if (typeof currentOpenMeteoPm25 === 'number' && currentOpenMeteoPm25 > 0) {
      return currentOpenMeteoPm25;
    }
    const rawUsAqi =
      typeof aqiData.iaqi?.pm25?.v === 'number'
        ? aqiData.iaqi.pm25.v
        : typeof aqiData.aqi === 'number'
          ? aqiData.aqi
          : 50;
    return usAqiToPm25Ug(rawUsAqi);
  }, [currentOpenMeteoPm25, aqiData]);

  const personal = useMemo(
    () => calculatePersonalImpact(ambientPm25Ug, swaps, hasPurifier),
    [ambientPm25Ug, swaps, hasPurifier]
  );

  const community = useMemo(
    () => calculateCommunityImpact(families, swaps),
    [families, swaps]
  );

  const ventilationGuide = useMemo(
    () => buildSmartVentilationGuidance(bestWindow),
    [bestWindow]
  );

  const toggleSwap = (id: RoutineSwapId) => {
    setSwaps((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveRoutineSwaps(next);
      return next;
    });
  };

  const handleTogglePurifier = () => {
    const next = !hasPurifier;
    setHasPurifier(next);
    onTogglePurifier?.(next);
  };

  const toggleAuditChip = (id: HomeAuditSourceId) => {
    setSelectedAuditIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExplainImpact = async () => {
    if (isExplaining) return;
    setIsExplaining(true);
    setExplainError(null);
    try {
      const bullets = await generateDirectImpactExplanation({
        aqiData,
        profile,
        standard: aqiStandard,
        swaps,
        personal,
        community,
      });
      setImpactBullets(bullets);
      setExplainStale(false);
    } catch {
      // Zero dead error boxes: render deterministic 3-bullet breakdown + Retry option
      setImpactBullets(
        buildDeterministicImpactBullets({
          aqiData,
          profile,
          standard: aqiStandard,
          swaps,
          personal,
          community,
        })
      );
      setExplainError('Showing offline breakdown (live AI busy).');
      setExplainStale(false);
    } finally {
      setIsExplaining(false);
    }
  };

  const handleGenerateBrief = async () => {
    if (isGeneratingBrief) return;
    setIsGeneratingBrief(true);
    setBriefError(null);
    setVoiceWarning(null);
    try {
      const generated = await generateFamilyCommunityBrief({
        aqiData,
        profile,
        standard: aqiStandard,
        language: briefLanguage,
        bestWindow,
        swaps,
      });
      setBriefText(generated);
      setBriefStale(false);
    } catch {
      setBriefText(
        buildDeterministicBriefFallback({
          aqiData,
          profile,
          standard: aqiStandard,
          language: briefLanguage,
          bestWindow,
          swaps,
        })
      );
      setBriefError('Generated offline template (live AI busy).');
      setBriefStale(false);
    } finally {
      setIsGeneratingBrief(false);
    }
  };

  const handleCopyBrief = async () => {
    if (!briefText) return;
    try {
      await navigator.clipboard.writeText(briefText);
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleToggleListen = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceWarning('Speech synthesis is not supported in this browser.');
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    if (!briefText) return;
    window.speechSynthesis.cancel();
    setVoiceWarning(null);

    const langMeta = BRIEF_LANGUAGE_OPTIONS.find((l) => l.id === briefLanguage)!;
    const availableVoices =
      voices.length > 0 ? voices : window.speechSynthesis.getVoices();

    let matchedVoice: SpeechSynthesisVoice | undefined;
    for (const prefix of langMeta.bcp47Prefixes) {
      matchedVoice = availableVoices.find((v) =>
        v.lang.toLowerCase().startsWith(prefix.toLowerCase())
      );
      if (matchedVoice) break;
    }

    if (langMeta.isNonLatin && !matchedVoice) {
      setVoiceWarning(
        `Your browser has no installed ${langMeta.label} voice — switch to English or Hinglish to listen.`
      );
      return;
    }

    const spoken = preprocessSpeechText(briefText);
    const utterance = new SpeechSynthesisUtterance(spoken);
    if (matchedVoice) {
      utterance.voice = matchedVoice;
      utterance.lang = matchedVoice.lang;
    } else {
      utterance.lang = 'en-IN';
    }
    utterance.rate = 0.98;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const selectedHacks = HOME_AUDIT_HACKS.filter((h) =>
    selectedAuditIds.includes(h.id)
  );

  return (
    <div className="space-y-6">
      {/* SECTION A: Low-Emission Routine & Direct Impact Simulator */}
      <section className="rounded-3xl border border-[#E3E3E3] bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E6F4EA] text-[#137333]">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-medium text-[#1F1F1F]">
                Low-Emission Routine &amp; Direct Impact Simulator
              </h2>
              <p className="text-xs text-[#444746]">
                Toggle everyday swaps to see real-time personal lung protection and RWA-scale emission reductions
              </p>
            </div>
          </div>
        </div>

        {/* 5 Daily Swap Toggles */}
        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
          {ROUTINE_SWAP_OPTIONS.map((opt) => {
            const active = swaps[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                role="switch"
                aria-checked={active}
                onClick={() => toggleSwap(opt.id)}
                className={[
                  'flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer',
                  active
                    ? 'border-[#0B57D0] bg-[#D3E3FD]/55'
                    : 'border-[#E3E3E3] bg-[#F8FAFD] hover:border-[#747775]',
                ].join(' ')}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#1F1F1F]">
                      {opt.title}
                    </span>
                    <span
                      className={[
                        'rounded-full px-2 py-0.5 text-[10px] font-medium',
                        opt.reducesCommunityEmissions
                          ? 'bg-[#E6F4EA] text-[#137333]'
                          : 'bg-[#F0F4F9] text-[#444746]',
                      ].join(' ')}
                    >
                      {opt.reducesCommunityEmissions
                        ? 'Personal + Community'
                        : 'Personal Only'}
                    </span>
                  </div>
                  <p className="text-xs text-[#444746]">
                    {opt.fromLabel} →{' '}
                    <span className="font-medium text-[#1F1F1F]">
                      {opt.toLabel}
                    </span>
                  </p>
                  <p className="text-[11px] text-[#444746]">{opt.scopeNote}</p>
                </div>

                <span
                  aria-hidden="true"
                  className={[
                    'mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors',
                    active ? 'bg-[#0B57D0]' : 'bg-[#C4C7C5]',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'h-5 w-5 rounded-full bg-white transition-transform',
                      active ? 'translate-x-5' : 'translate-x-0',
                    ].join(' ')}
                  />
                </span>
              </button>
            );
          })}
        </div>

        {/* Deterministic Real-Time Impact Cards */}
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Personal Protection Card */}
          <div className="rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0B57D0]" />
                <h3 className="text-sm font-semibold text-[#1F1F1F]">
                  Personal Protection
                </h3>
              </div>
              <span className="rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-xs font-semibold text-[#137333]">
                {personal.reductionPercent}% lower exposure
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#E3E3E3] bg-white p-3">
                <p className="text-[11px] text-[#444746]">Before Swaps</p>
                <p className="mt-0.5 text-lg font-semibold text-[#1F1F1F]">
                  {personal.beforeUgPerDay}
                </p>
                <p className="text-[10px] text-[#444746]">µg PM2.5/day</p>
              </div>
              <div className="rounded-xl border border-[#0B57D0]/40 bg-white p-3">
                <p className="text-[11px] text-[#0B57D0]">After Swaps</p>
                <p className="mt-0.5 text-lg font-semibold text-[#0B57D0]">
                  {personal.afterUgPerDay}
                </p>
                <p className="text-[10px] text-[#444746]">µg PM2.5/day</p>
              </div>
              <div className="rounded-xl border border-[#E3E3E3] bg-white p-3">
                <p className="text-[11px] text-[#444746]">90-Day Savings</p>
                <p className="mt-0.5 text-lg font-semibold text-[#137333]">
                  {personal.cigarettesAvoided90d}
                </p>
                <p className="text-[10px] text-[#444746]">cigarettes avoided</p>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-[#444746]">
              Includes ambient outdoor air + typical indoor cooking &amp; sweeping PM2.5.
            </p>
          </div>

          {/* Community Scaling Slider Card */}
          <div className="rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#0B57D0]" />
                <h3 className="text-sm font-semibold text-[#1F1F1F]">
                  Community / RWA Scaling (90 Days)
                </h3>
              </div>
              <span className="rounded-full bg-[#D3E3FD] px-2.5 py-0.5 text-xs font-semibold text-[#041E49]">
                {families} families
              </span>
            </div>

            <div className="mt-3">
              <input
                type="range"
                min={10}
                max={500}
                step={10}
                value={families}
                aria-label="Number of families in your apartment or RWA"
                onChange={(e) => setFamilies(Number(e.target.value))}
                className="w-full accent-[#0B57D0] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-[#444746]">
                <span>10 families</span>
                <span>250</span>
                <span>500 families</span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#E3E3E3] bg-white p-3">
                <p className="text-[11px] text-[#444746]">CO₂ Avoided</p>
                <p className="mt-0.5 text-lg font-semibold text-[#1F1F1F]">
                  {community.co2AvoidedKg.toLocaleString()}
                </p>
                <p className="text-[10px] text-[#444746]">kg</p>
              </div>
              <div className="rounded-xl border border-[#E3E3E3] bg-white p-3">
                <p className="text-[11px] text-[#444746]">Fine PM2.5 Cut</p>
                <p className="mt-0.5 text-lg font-semibold text-[#1F1F1F]">
                  {community.pm25PreventedKg}
                </p>
                <p className="text-[10px] text-[#444746]">kg prevented</p>
              </div>
              <div className="rounded-xl border border-[#E3E3E3] bg-white p-3">
                <p className="text-[11px] text-[#444746]">Diesel Cars</p>
                <p className="mt-0.5 text-lg font-semibold text-[#137333]">
                  {community.carsRemoved}
                </p>
                <p className="text-[10px] text-[#444746]">equiv. removed</p>
              </div>
            </div>

            {!community.hasEmissionSwaps && (
              <p className="mt-2.5 text-[11px] text-[#B06000]">
                Enable Commute, Cooking, or Floor Cleaning swaps above to see RWA-scale neighborhood emission reductions.
              </p>
            )}
          </div>
        </div>

        {/* Direct Impact AI Explainer */}
        <div className="mt-5 rounded-2xl border border-[#E3E3E3] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#0B57D0]" />
              <span className="text-sm font-medium text-[#1F1F1F]">
                Direct Impact AI Breakdown
              </span>
              {explainStale && (
                <span className="rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-medium text-[#B06000]">
                  Choices changed — click to refresh explanation
                </span>
              )}
            </div>

            <Button
              variant="primary"
              onClick={() => void handleExplainImpact()}
              disabled={isExplaining}
              className="px-4 py-2 text-xs"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isExplaining
                ? 'Analyzing...'
                : 'Explain Direct Impact of My Choices'}
            </Button>
          </div>

          {explainError && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#444746]">
              <span>{explainError}</span>
              <button
                type="button"
                onClick={() => void handleExplainImpact()}
                className="inline-flex items-center gap-1 font-medium text-[#0B57D0] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}

          {impactBullets && impactBullets.length > 0 && (
            <ul aria-live="polite" className="mt-4 space-y-2">
              {impactBullets.map((bullet, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-[#E3E3E3] bg-[#F8FAFD] px-3.5 py-2.5 text-sm leading-relaxed text-[#1F1F1F]"
                >
                  <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#0B57D0]" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* SECTION B: Personalized Indoor Air Quality (IAQ) Hacks */}
      <section className="rounded-3xl border border-[#E3E3E3] bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
              <Home className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-medium text-[#1F1F1F]">
                Personalized Indoor Air Quality (IAQ) Hacks
              </h2>
              <p className="text-xs text-[#444746]">
                Select your home emission sources for deterministic, zero-cost fixes
              </p>
            </div>
          </div>

          {/* Inline Air Purifier Toggle Pill */}
          <button
            type="button"
            role="switch"
            aria-checked={hasPurifier}
            onClick={handleTogglePurifier}
            className={[
              'inline-flex items-center gap-2 self-start rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:self-auto',
              hasPurifier
                ? 'border-[#0B57D0] bg-[#D3E3FD] text-[#041E49]'
                : 'border-[#E3E3E3] bg-[#F8FAFD] text-[#444746] hover:bg-[#F0F4F9]',
            ].join(' ')}
          >
            <Fan className="h-3.5 w-3.5" />
            <span>I have an air purifier</span>
            <span className="font-semibold">{hasPurifier ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        {/* 4-Chip Home Audit Selector */}
        <div
          role="group"
          aria-label="Home emission sources"
          className="mt-5 flex flex-wrap gap-2"
        >
          {HOME_AUDIT_HACKS.map((hack) => {
            const active = selectedAuditIds.includes(hack.id);
            return (
              <button
                key={hack.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleAuditChip(hack.id)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'border-[#0B57D0] bg-[#D3E3FD] text-[#041E49]'
                    : 'border-[#E3E3E3] bg-white text-[#1F1F1F] hover:bg-[#F8FAFD]',
                ].join(' ')}
              >
                {active && <Check className="h-3.5 w-3.5 text-[#0B57D0]" />}
                {hack.label}
              </button>
            );
          })}
        </div>

        {/* 1. ₹0 Immediate Household Fixes */}
        <div className="mt-6 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#444746]">
            ₹0 Immediate Household Fixes
          </h3>
          {selectedHacks.length === 0 ? (
            <p className="rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-4 text-xs text-[#444746]">
              Select one or more indoor sources above to see targeted ₹0 fixes.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {selectedHacks.map((hack) => (
                <div
                  key={hack.id}
                  className="rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1F1F1F]">
                      {hack.hackTitle}
                    </span>
                    <span className="rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-medium text-[#137333]">
                      {hack.reductionBadge}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#444746]">
                    {hack.hackDetail}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Low-Cost DIY Clean Air Alternative (prominent when no purifier) */}
        {!hasPurifier && (
          <div className="mt-5 rounded-2xl border border-[#0B57D0]/35 bg-[#D3E3FD]/35 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#041E49]">
                Low-Cost DIY Clean Air Alternative (₹1,500–₹2,000 vs ₹15,000)
              </h3>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#0B57D0]">
                Saves ~₹13,000
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#1F1F1F]">
              Tape a standard <strong>MERV-13 / HEPA replacement filter</strong> (₹700–₹900) onto the intake side of a regular 12-inch box or table fan (₹900–₹1,100) using cardboard shrouds and masking tape (mini Corsi-Rosenthal setup). It delivers comparable clean air delivery in a bedroom at roughly 1/8th the cost of a ₹15,000 commercial purifier.
            </p>
          </div>
        )}

        {/* 3. Smart Ventilation Rule */}
        <div
          className={[
            'mt-5 flex items-start gap-3 rounded-2xl border p-4',
            ventilationGuide.isHighPollution
              ? 'border-[#F2B8B5] bg-[#FCE8E6]/60'
              : 'border-[#E3E3E3] bg-[#E6F4EA]/55',
          ].join(' ')}
        >
          <Wind
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              ventilationGuide.isHighPollution
                ? 'text-[#B3261E]'
                : 'text-[#137333]'
            }`}
          />
          <div>
            <p className="text-sm font-semibold text-[#1F1F1F]">
              Smart Ventilation Rule: {ventilationGuide.title}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#444746]">
              {ventilationGuide.detail}
            </p>
          </div>
        </div>
      </section>

      {/* SECTION C: Family & Community Smog Brief (WhatsApp + Audio) */}
      <section className="rounded-3xl border border-[#E3E3E3] bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-medium text-[#1F1F1F]">
                Family &amp; Community Smog Brief
              </h2>
              <p className="text-xs text-[#444746]">
                Generate a multilingual WhatsApp-ready advisory or listen aloud
              </p>
            </div>
          </div>
        </div>

        {/* Language Pills + Generate Button */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Brief language"
            className="flex flex-wrap gap-1.5"
          >
            {BRIEF_LANGUAGE_OPTIONS.map((lang) => {
              const active = briefLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setBriefLanguage(lang.id)}
                  className={[
                    'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                    active
                      ? 'border-[#0B57D0] bg-[#D3E3FD] text-[#041E49]'
                      : 'border-[#E3E3E3] bg-white text-[#444746] hover:bg-[#F0F4F9]',
                  ].join(' ')}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>

          <Button
            variant="primary"
            onClick={() => void handleGenerateBrief()}
            disabled={isGeneratingBrief}
            className="px-4 py-2 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isGeneratingBrief
              ? 'Generating...'
              : 'Generate Family / RWA Brief'}
          </Button>
        </div>

        {briefStale && briefText && (
          <p className="mt-3 text-xs text-[#B06000]">
            City or language changed — click &quot;Generate Family / RWA Brief&quot; to update.
          </p>
        )}

        {briefError && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#444746]">
            <span>{briefError}</span>
            <button
              type="button"
              onClick={() => void handleGenerateBrief()}
              className="inline-flex items-center gap-1 font-medium text-[#0B57D0] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Retry
            </button>
          </div>
        )}

        {briefText && (
          <div className="mt-5 space-y-3">
            <div className="rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-4 text-sm leading-relaxed text-[#1F1F1F] whitespace-pre-wrap">
              {renderWhatsAppPreview(briefText)}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="outlined"
                onClick={() => void handleCopyBrief()}
                className="px-4 py-2 text-xs"
              >
                {copiedBrief ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#137333]" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy for WhatsApp
                  </>
                )}
              </Button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(briefText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0B57D0] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0842A0]"
              >
                Share on WhatsApp
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              <Button
                variant="outlined"
                onClick={handleToggleListen}
                className="px-4 py-2 text-xs"
              >
                {isSpeaking ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-[#B3261E]" />
                    Stop
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    Listen
                  </>
                )}
              </Button>
            </div>

            {voiceWarning && (
              <p className="text-xs text-[#B06000]">{voiceWarning}</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
