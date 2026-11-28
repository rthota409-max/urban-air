import { useState } from 'react';
import { Info } from 'lucide-react';
import type { WaqiIaqiMetric } from '../../types/aqi';
import { getAqiCategory, POLLUTANT_LIST } from '../../utils/aqiAdvisory';

interface PollutantBreakdownProps {
  iaqi: Record<string, WaqiIaqiMetric | undefined>;
  dominantPollutant?: string;
}

export function PollutantBreakdown({
  iaqi,
  dominantPollutant,
}: PollutantBreakdownProps) {
  const [openTooltipKey, setOpenTooltipKey] = useState<string | null>(null);
  const available = POLLUTANT_LIST.filter(
    (meta) => iaqi[meta.key] !== undefined
  );

  if (available.length === 0) return null;

  return (
    <section className="rounded-3xl border border-[#E3E3E3] bg-white p-6">
      <div className="mb-4">
        <h2 className="text-base font-medium text-[#1F1F1F]">
          Pollutant Breakdown
        </h2>
        <p className="text-xs text-[#444746]">
          Individual sub-index readings compared against WHO / CPCB safe limits
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {available.map((meta) => {
          const val = iaqi[meta.key]!.v;
          const isDominant =
            dominantPollutant?.toLowerCase() === meta.key.toLowerCase();
          const percent = Math.min(
            Math.max((val / meta.maxScale) * 100, 4),
            100
          );
          const category = getAqiCategory(val);
          const tooltipOpen = openTooltipKey === meta.key;

          return (
            <div
              key={meta.key}
              className={[
                'relative rounded-2xl border p-4 transition-colors',
                isDominant
                  ? 'border-[#0B57D0] bg-[#F8FAFD]'
                  : 'border-[#E3E3E3] bg-white',
              ].join(' ')}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-[#1F1F1F]">
                      {meta.shortLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenTooltipKey((prev) =>
                          prev === meta.key ? null : meta.key
                        )
                      }
                      aria-label={`About ${meta.shortLabel}`}
                      title={meta.tooltip}
                      className="rounded-full p-0.5 text-[#747775] hover:bg-[#F0F4F9] hover:text-[#0B57D0] cursor-pointer"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                    {isDominant && (
                      <span className="rounded-full bg-[#D3E3FD] px-2 py-0.5 text-[11px] font-medium text-[#041E49]">
                        Primary
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#444746]">
                    {meta.fullName}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <span className="text-lg font-semibold text-[#1F1F1F]">
                    {val}
                  </span>
                  <span className="ml-1 text-[11px] text-[#444746]">
                    {meta.unit}
                  </span>
                </div>
              </div>

              {tooltipOpen && (
                <p className="animate-reveal mt-2 rounded-xl border border-[#E3E3E3] bg-[#F0F4F9] px-3 py-2 text-xs leading-relaxed text-[#1F1F1F]">
                  {meta.tooltip}
                </p>
              )}

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#F0F4F9]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${percent}%`,
                    backgroundColor: category.barColor,
                  }}
                />
              </div>

              <p className="mt-2 text-[11px] text-[#444746]">
                {meta.safeLimitLabel}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
