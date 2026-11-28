import type { WaqiForecastDay } from '../../types/aqi';
import { getAqiCategory } from '../../utils/aqiAdvisory';

interface ForecastSectionProps {
  pm25Forecast?: WaqiForecastDay[];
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

export function ForecastSection({ pm25Forecast }: ForecastSectionProps) {
  if (!pm25Forecast || pm25Forecast.length === 0) return null;

  const todayStr = new Date().toISOString().slice(0, 10);
  const upcoming = pm25Forecast.filter((d) => d.day >= todayStr).slice(0, 5);

  if (upcoming.length === 0) return null;

  return (
    <section className="rounded-3xl border border-[#E3E3E3] bg-white p-6">
      <div className="mb-4">
        <h2 className="text-base font-medium text-[#1F1F1F]">
          Multi-Day PM2.5 Forecast
        </h2>
        <p className="text-xs text-[#444746]">
          Projected 24h station average (includes early-morning &amp; night peaks)
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {upcoming.map((day) => {
          const cat = getAqiCategory(day.avg);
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
