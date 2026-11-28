import { useEffect, useMemo, useRef, useState } from 'react';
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
  saveRoutineSwaps,
  usAqiToPm25Ug,
  type HomeAuditSourceId,
  type RoutineSwapId,
  type RoutineSwapsState,
} from '../../utils/routineImpact';
import { CommunitySmogBriefSection } from './CommunitySmogBriefSection';
import { RoutineSimulatorSection } from './RoutineSimulatorSection';
import { preprocessSpeechText } from './routineViewHelpers';
import { ZeroCostIaqSection } from './ZeroCostIaqSection';

interface RoutineImpactViewProps {
  profile: UserProfile;
  aqiData: WaqiData;
  aqiStandard: AqiStandard;
  bestWindow: BestOutdoorWindow | null;
  currentOpenMeteoPm25?: number | null;
  onTogglePurifier?: (hasPurifier: boolean) => void;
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

  const impactBulletsRef = useRef<string[] | null>(null);
  impactBulletsRef.current = impactBullets;
  const briefTextRef = useRef<string | null>(null);
  briefTextRef.current = briefText;

  // Mark AI explanation stale when toggles, slider, or city change
  useEffect(() => {
    if (impactBulletsRef.current) {
      setExplainStale(true);
    }
  }, [swaps, families, aqiData.city.name, hasPurifier]);

  // Mark brief stale and cancel speech when city or language changes
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setVoiceWarning(null);
    if (briefTextRef.current) {
      setBriefStale(true);
    }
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

    const langMeta = BRIEF_LANGUAGE_OPTIONS.find(
      (l) => l.id === briefLanguage
    )!;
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
      <RoutineSimulatorSection
        swaps={swaps}
        onToggleSwap={toggleSwap}
        families={families}
        onChangeFamilies={setFamilies}
        personal={personal}
        community={community}
        explainStale={explainStale}
        isExplaining={isExplaining}
        onExplainImpact={() => void handleExplainImpact()}
        explainError={explainError}
        impactBullets={impactBullets}
      />

      {/* SECTION B: Personalized Indoor Air Quality (IAQ) Hacks */}
      <ZeroCostIaqSection
        hasPurifier={hasPurifier}
        onTogglePurifier={handleTogglePurifier}
        selectedAuditIds={selectedAuditIds}
        onToggleAuditChip={toggleAuditChip}
        selectedHacks={selectedHacks}
        ventilationGuide={ventilationGuide}
      />

      {/* SECTION C: Family & Community Smog Brief (WhatsApp + Audio) */}
      <CommunitySmogBriefSection
        briefLanguage={briefLanguage}
        onSelectLanguage={setBriefLanguage}
        isGeneratingBrief={isGeneratingBrief}
        onGenerateBrief={() => void handleGenerateBrief()}
        briefStale={briefStale}
        briefError={briefError}
        briefText={briefText}
        copiedBrief={copiedBrief}
        onCopyBrief={() => void handleCopyBrief()}
        isSpeaking={isSpeaking}
        onToggleListen={handleToggleListen}
        voiceWarning={voiceWarning}
      />
    </div>
  );
}
