import { Clock, ShieldAlert } from 'lucide-react';
import type {
  AqiStandard,
  BestOutdoorWindow,
  OpenMeteoData,
} from '../../types/aqi';
import {
  getAqiCategory,
  getHourlyPointAqi,
  getLocalDateKey,
} from '../../utils/aqiAdvisory';

interface HourlyTrendCardProps {
  openMeteo: OpenMeteoData | null;
  aqiStandard: AqiStandard;
  bestWindow: BestOutdoorWindow | null;
}

export function HourlyTrendCard({
  openMeteo,
  aqiStandard,
  bestWindow,
}: HourlyTrendCardProps) {
  if (!openMeteo || openMeteo.hourly.length === 0) return null;

  const todayStr = getLocalDateKey();
  const todayOnly = openMeteo.hourly.filter((p) =>
    p.timeIso.startsWith(todayStr)
  );
  const baseHours = todayOnly.length > 0 ? todayOnly : openMeteo.hourly.slice(0, 24);
  const samplePoints = baseHours.filter((_, idx) => idx % 2 === 0);
  const values = samplePoints.map(
    (p) => getHourlyPointAqi(p, aqiStandard) ?? 0
  );
  const maxVal = Math.max(100, ...values);
  const currentHour = new Date().getHours();
  const standardLabel = aqiStandard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI';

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
            24-hour {standardLabel} curve from Open-Meteo showing how air quality shifts today
          </p>
        </div>

        {bestWindow && (
          <div
            className={[
              'inline-flex items-center gap-2 self-start rounded-full px-3.5 py-1.5 text-xs font-medium sm:self-auto',
              bestWindow.isHighPollution
                ? 'bg-[#FCE8E6] text-[#B3261E]'
                : 'bg-[#E6F4EA] text-[#137333]',
            ].join(' ')}
          >
            {bestWindow.isHighPollution ? (
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Clock className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {bestWindow.isHighPollution
                ? bestWindow.summaryText
                : `Best window: ${bestWindow.summaryText}`}
            </span>
          </div>
        )}
      </div>

      {/* Clean Hourly Bar Chart */}
      <div className="mt-5 grid grid-cols-12 items-end gap-1.5 sm:gap-2">
        {samplePoints.map((point, idx) => {
          const val = values[idx];
          const heightPercent = Math.max(Math.round((val / maxVal) * 100), 10);
          const category = getAqiCategory(val, aqiStandard);
          const isNow = Math.abs(point.hour24 - currentHour) <= 1;

          return (
            <div
              key={point.timeIso}
              title={`${point.hourLabel}: ${val} ${standardLabel} (${category.label})`}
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
