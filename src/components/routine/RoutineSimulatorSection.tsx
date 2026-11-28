import {
  Check,
  Leaf,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  ROUTINE_SWAP_OPTIONS,
  type CommunityImpactMetrics,
  type PersonalImpactMetrics,
  type RoutineSwapId,
  type RoutineSwapsState,
} from '../../utils/routineImpact';
import { Button } from '../ui/Button';

interface RoutineSimulatorSectionProps {
  swaps: RoutineSwapsState;
  onToggleSwap: (id: RoutineSwapId) => void;
  families: number;
  onChangeFamilies: (count: number) => void;
  personal: PersonalImpactMetrics;
  community: CommunityImpactMetrics;
  explainStale: boolean;
  isExplaining: boolean;
  onExplainImpact: () => void;
  explainError: string | null;
  impactBullets: string[] | null;
}

/** Interactive 5-swap routine simulator, personal lung protection, RWA scaling, and AI breakdown. */
export function RoutineSimulatorSection({
  swaps,
  onToggleSwap,
  families,
  onChangeFamilies,
  personal,
  community,
  explainStale,
  isExplaining,
  onExplainImpact,
  explainError,
  impactBullets,
}: RoutineSimulatorSectionProps) {
  return (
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
              Toggle everyday swaps to see real-time personal lung protection
              and RWA-scale emission reductions
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
        {ROUTINE_SWAP_OPTIONS.map((opt) => {
          const active = swaps[opt.id];
          return (
            <button
              key={opt.id}
              type="button"
              role="switch"
              aria-checked={active}
              onClick={() => onToggleSwap(opt.id)}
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

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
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
            Includes ambient outdoor air + typical indoor cooking &amp; sweeping
            PM2.5.
          </p>
        </div>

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
              onChange={(e) => onChangeFamilies(Number(e.target.value))}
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
              Enable Commute, Cooking, or Floor Cleaning swaps above to see
              RWA-scale neighborhood emission reductions.
            </p>
          )}
        </div>
      </div>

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
            onClick={onExplainImpact}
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
              onClick={onExplainImpact}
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
  );
}
