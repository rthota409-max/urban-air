import { Droplets, Gauge, Sun, Thermometer, Wind } from 'lucide-react';
import type { WaqiIaqiMetric } from '../../types/aqi';

interface AtmosphereMetricsProps {
  iaqi: Record<string, WaqiIaqiMetric | undefined>;
  openMeteoWind?: number | null;
  openMeteoUv?: number | null;
}

export function AtmosphereMetrics({
  iaqi,
  openMeteoWind,
  openMeteoUv,
}: AtmosphereMetricsProps) {
  const windValue =
    iaqi.w?.v !== undefined
      ? `${(Math.round(iaqi.w.v * 3.6 * 10) / 10).toFixed(1)} km/h`
      : typeof openMeteoWind === 'number'
        ? `${openMeteoWind.toFixed(1)} km/h`
        : null;

  const uvValue =
    typeof openMeteoUv === 'number' ? openMeteoUv.toFixed(1) : null;

  const items = [
    iaqi.t !== undefined && {
      key: 't',
      label: 'Temperature',
      value: `${iaqi.t.v.toFixed(1)} °C`,
      Icon: Thermometer,
    },
    iaqi.h !== undefined && {
      key: 'h',
      label: 'Humidity',
      value: `${Math.round(iaqi.h.v)}%`,
      Icon: Droplets,
    },
    iaqi.p !== undefined && {
      key: 'p',
      label: 'Pressure',
      value: `${Math.round(iaqi.p.v)} hPa`,
      Icon: Gauge,
    },
    windValue !== null && {
      key: 'w',
      label: 'Wind Speed',
      value: windValue,
      Icon: Wind,
    },
    uvValue !== null && {
      key: 'uv',
      label: 'UV Index',
      value: uvValue,
      Icon: Sun,
    },
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    value: string;
    Icon: typeof Thermometer;
  }>;

  if (items.length === 0) return null;

  return (
    <section aria-label="Environmental conditions">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.map(({ key, label, value, Icon }) => (
          <div
            key={key}
            className="flex items-center gap-3 rounded-[22px] border border-[#E3E3E3] bg-white p-4"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D3E3FD] text-[#0B57D0]">
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-[#444746]">{label}</p>
              <p className="text-sm font-semibold text-[#1F1F1F]">{value}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
