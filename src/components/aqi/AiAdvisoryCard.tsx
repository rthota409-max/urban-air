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
    <section className="rounded-3xl border border-[#E3E3E3] bg-white p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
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
        <div className="mt-5 space-y-3">
          <div className="h-5 w-3/4 animate-pulse rounded-lg bg-[#F0F4F9]" />
          <div className="h-12 animate-pulse rounded-xl bg-[#F0F4F9]" />
          <div className="h-12 animate-pulse rounded-xl bg-[#F0F4F9]" />
          <div className="h-12 animate-pulse rounded-xl bg-[#F0F4F9]" />
        </div>
      ) : error && !cached ? (
        <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-[#E3E3E3] bg-[#FCE8E6]/40 p-4">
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
        <div className="mt-5 space-y-4">
          <p className="text-[15px] font-medium leading-snug text-[#1F1F1F]">
            {cached.advisory.headline}
          </p>

          <ul className="space-y-2.5">
            {cached.advisory.recommendations.map((tip, index) => (
              <li
                key={index}
                className="flex items-start gap-3 rounded-xl border border-[#E3E3E3] bg-[#F8FAFD] px-4 py-3 text-sm leading-relaxed text-[#1F1F1F]"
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
