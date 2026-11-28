import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  AQI_REFRESH_DELTA,
  type CachedAiAdvisory,
} from '../../services/geminiAdvisoryService';
import { Button } from '../ui/Button';

interface AiAdvisoryCardProps {
  cached: CachedAiAdvisory | null;
  isLoading: boolean;
  error: string | null;
  firstName: string;
  onRegenerate: () => void;
}

const REFRESH_COOLDOWN_MS = 5000;

function SnapFingersLoader() {
  return (
    <div className="flex items-center gap-4 py-3">
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D3E3FD]/70">
        <svg
          viewBox="0 0 48 48"
          className="h-10 w-10"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Snap Sparkles */}
          <g className="ua-snap-spark">
            <line
              x1="28"
              y1="6"
              x2="28"
              y2="11"
              stroke="#0B57D0"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="36"
              y1="9"
              x2="32.5"
              y2="12.5"
              stroke="#0B57D0"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="39"
              y1="17"
              x2="34"
              y2="17"
              stroke="#34A853"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="21"
              y1="9"
              x2="24"
              y2="12.5"
              stroke="#FBBC04"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>

          {/* Minimalist Snapping Hand */}
          <g className="ua-snap-hand">
            {/* Palm */}
            <rect
              x="16"
              y="24"
              width="15"
              height="15"
              rx="6"
              fill="#F5CCA8"
              stroke="#0B57D0"
              strokeWidth="1.5"
            />
            {/* Index finger */}
            <path
              d="M21 24 L20 14 C20 12.5 22.5 12.5 22.8 14 L24 24"
              fill="#F5CCA8"
              stroke="#0B57D0"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Thumb & Middle finger snapping */}
            <path
              d="M25 25 L29 16 C29.8 14.8 31.8 15.8 31 17.2 L27 26"
              fill="#F5CCA8"
              stroke="#0B57D0"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M16 30 L12 24 C11.2 22.8 13 21.6 14 22.8 L17.5 27"
              fill="#F5CCA8"
              stroke="#0B57D0"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      </div>

      <div className="space-y-1">
        <p className="text-sm font-medium text-[#1F1F1F]">
          Snapping together your personalized advice...
        </p>
        <p className="text-xs text-[#444746]">
          Calibrating routine, health profile, and live AQI
        </p>
      </div>
    </div>
  );
}

export function AiAdvisoryCard({
  cached,
  isLoading,
  error,
  firstName,
  onRegenerate,
}: AiAdvisoryCardProps) {
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= cooldownUntil) {
        window.clearInterval(timer);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  const isCoolingDown = cooldownUntil > now;
  const remainingSec = Math.ceil((cooldownUntil - now) / 1000);

  const handleManualRefresh = () => {
    if (isLoading || isCoolingDown) return;
    setNow(Date.now());
    setCooldownUntil(Date.now() + REFRESH_COOLDOWN_MS);
    onRegenerate();
  };

  return (
    <section
      className={[
        'ua-edge-glow-ring ua-gemini-canvas ua-edge-glow-inner relative overflow-hidden rounded-3xl border border-[#E3E3E3] p-6',
        isLoading ? 'ua-edge-glow-active' : '',
      ].join(' ')}
    >
      <div className="relative z-10 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-medium text-[#1F1F1F]">
              AI Health Suggestions for {firstName}
            </h2>
            <p className="text-xs text-[#444746]">
              {cached
                ? `Tailored at AQI ${cached.aqi} · Auto-updates when AQI shifts by ±${AQI_REFRESH_DELTA}`
                : 'Personalized guidance based on live air quality and your profile'}
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          onClick={handleManualRefresh}
          disabled={isLoading || isCoolingDown}
          className="self-start px-3 py-1.5 text-xs sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          {isLoading
            ? 'Updating...'
            : isCoolingDown
              ? `Wait ${remainingSec}s`
              : 'Refresh'}
        </Button>
      </div>

      {isLoading ? (
        <div className="relative z-10 mt-4">
          <SnapFingersLoader />
          <div className="mt-2 space-y-2.5">
            <div className="h-11 animate-pulse rounded-xl bg-white/60" />
            <div className="h-11 animate-pulse rounded-xl bg-white/60" />
          </div>
        </div>
      ) : error && !cached ? (
        <div className="relative z-10 mt-5 flex items-center justify-between gap-4 rounded-2xl border border-[#E3E3E3] bg-[#FCE8E6]/40 p-4">
          <div className="flex items-center gap-2.5 text-sm text-[#B3261E]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            variant="outlined"
            onClick={handleManualRefresh}
            disabled={isCoolingDown}
            className="px-4 py-1.5 text-xs"
          >
            Retry
          </Button>
        </div>
      ) : cached ? (
        <div className="relative z-10 mt-5 space-y-4">
          <p className="text-[15px] font-medium leading-snug text-[#1F1F1F]">
            {cached.advisory.headline}
          </p>

          <ul className="space-y-2.5">
            {cached.advisory.recommendations.map((tip, index) => (
              <li
                key={index}
                className="flex items-start gap-3 rounded-xl border border-[#E3E3E3] bg-white/85 px-4 py-3 text-sm leading-relaxed text-[#1F1F1F]"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0B57D0]" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2 pt-1 text-xs text-[#444746]">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#0B57D0]" />
            <span>{cached.advisory.bestTimeNote}</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
