import { Clock } from 'lucide-react';
import type { OpenMeteoData } from '../../types/aqi';
import { getAqiCategory } from '../../utils/aqiAdvisory';

interface HourlyTrendCardProps {
  openMeteo: OpenMeteoData | null;
}

export function HourlyTrendCard({ openMeteo }: HourlyTrendCardProps) {
  if (!openMeteo || openMeteo.hourly.length === 0) return null;

  const samplePoints = openMeteo.hourly.filter((_, idx) => idx % 2 === 0);
  const maxVal = Math.max(
    100,
    ...samplePoints.map((p) => (typeof p.usAqi === 'number' ? p.usAqi : 0))
  );
  const currentHour = new Date().getHours();

  return (
    <section
      id="section-forecast"
      className="scroll-mt-24 rounded-3xl border border-[#E3E3E3] bg-white p-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-medium text-[#1F1F1F]">
            Today&apos;s Hourly Trend &amp; Best Window
          </h2>
          <p className="text-xs text-[#444746]">
            24-hour US AQI curve from Open-Meteo showing how air quality shifts today
          </p>
        </div>

        {openMeteo.bestWindow && (
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-[#E6F4EA] px-3.5 py-1.5 text-xs font-medium text-[#137333] sm:self-auto">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>Best window: {openMeteo.bestWindow.summaryText}</span>
          </div>
        )}
      </div>

      {/* Clean Hourly Bar Chart */}
      <div className="mt-5 grid grid-cols-12 items-end gap-1.5 sm:gap-2">
        {samplePoints.map((point) => {
          const val = typeof point.usAqi === 'number' ? point.usAqi : 0;
          const heightPercent = Math.max(Math.round((val / maxVal) * 100), 10);
          const category = getAqiCategory(val);
          const isNow = Math.abs(point.hour24 - currentHour) <= 1;

          return (
            <div
              key={point.timeIso}
              title={`${point.hourLabel}: ${val} AQI (${category.label})`}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="text-[10px] font-medium text-[#444746]">
                {val}
              </span>
              <div className="flex h-24 w-full items-end rounded-lg bg-[#F0F4F9] p-0.5">
                <div
                  className="w-full rounded-md transition-all duration-300"
                  style={{
                    height: `${heightPercent}%`,
                    backgroundColor: category.barColor,
                    opacity: isNow ? 1 : 0.78,
                  }}
                />
              </div>
              <span
                className={[
                  'text-[10px]',
                  isNow
                    ? 'font-semibold text-[#0B57D0]'
                    : 'text-[#444746]',
                ].join(' ')}
              >
                {point.hourLabel}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
