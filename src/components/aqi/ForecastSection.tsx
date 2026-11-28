import type {
  AqiStandard,
  OpenMeteoData,
  WaqiForecastDay,
} from '../../types/aqi';
import {
  getAqiCategory,
  getDisplayAqi,
  getMultiDayForecastFromHourly,
} from '../../utils/aqiAdvisory';

interface ForecastSectionProps {
  pm25Forecast?: WaqiForecastDay[];
  openMeteo?: OpenMeteoData | null;
  aqiStandard: AqiStandard;
}

function formatForecastDate(dateStr: string): string {
  const todayStr = new Date().toISOString().slice(0, 10);
  if (dateStr === todayStr) return 'Today';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function ForecastSection({
  pm25Forecast,
  openMeteo,
  aqiStandard,
}: ForecastSectionProps) {
  const standardLabel = aqiStandard === 'india_naqi' ? 'India NAQI' : 'US EPA AQI';

  const openMeteoDays =
    openMeteo && openMeteo.hourly.length > 0
      ? getMultiDayForecastFromHourly(openMeteo.hourly, aqiStandard)
      : [];

  const todayStr = new Date().toISOString().slice(0, 10);
  const upcoming =
    openMeteoDays.length > 0
      ? openMeteoDays
      : (pm25Forecast ?? [])
          .filter((d) => d.day >= todayStr)
          .slice(0, 5)
          .map((d) => ({
            day: d.day,
            avg: getDisplayAqi(d.avg, aqiStandard) as number,
            min: getDisplayAqi(d.min, aqiStandard) as number,
            max: getDisplayAqi(d.max, aqiStandard) as number,
          }));

  if (upcoming.length === 0) return null;

  return (
    <section className="rounded-3xl border border-[#E3E3E3] bg-white p-6">
      <div className="mb-4 flex flex-col justify-between gap-1 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-base font-medium text-[#1F1F1F]">
            Multi-Day PM2.5 Forecast ({standardLabel})
          </h2>
          <p className="text-xs text-[#444746]">
            Projected 24h average aligned to {standardLabel}
          </p>
        </div>
        <span className="text-[11px] font-medium text-[#444746]">
          Forecast confidence: High (Day 1–2) · Moderate (Day 3–5)
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {upcoming.map((day) => {
          const cat = getAqiCategory(day.avg, aqiStandard);

          return (
            <div
              key={day.day}
              className="flex flex-col justify-between rounded-2xl border border-[#E3E3E3] bg-[#F8FAFD] p-4"
            >
              <div className="flex items-center justify-between gap-2 lg:flex-col lg:items-start">
                <span className="text-xs font-medium text-[#444746]">
                  {formatForecastDate(day.day)}
                </span>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cat.pillBg} ${cat.pillText}`}
                >
                  {cat.label}
                </span>
              </div>

              <div className="mt-3 flex items-baseline justify-between lg:mt-4">
                <div>
                  <span className="text-2xl font-semibold text-[#1F1F1F]">
                    {day.avg}
                  </span>
                  <span className="ml-1 text-xs text-[#444746]">avg</span>
                </div>
                <span className="text-xs text-[#444746]">
                  {day.min}–{day.max}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
