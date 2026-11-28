import type {
  BestOutdoorWindow,
  OpenMeteoData,
  OpenMeteoHourlyPoint,
} from '../types/aqi';

interface OpenMeteoAirResponse {
  hourly?: {
    time?: string[];
    us_aqi?: Array<number | null>;
    pm2_5?: Array<number | null>;
    uv_index?: Array<number | null>;
  };
}

interface OpenMeteoWeatherResponse {
  hourly?: {
    time?: string[];
    wind_speed_10m?: Array<number | null>;
    uv_index?: Array<number | null>;
  };
}

function formatHourLabel(isoTime: string): { label: string; hour24: number } {
  const match = isoTime.match(/T(\d{2}):/);
  const hour24 = match ? Number(match[1]) : 0;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { label: `${hour12} ${period}`, hour24 };
}

function computeBestOutdoorWindow(
  points: OpenMeteoHourlyPoint[]
): BestOutdoorWindow | null {
  const daytime = points.filter(
    (p) => p.hour24 >= 6 && p.hour24 <= 21 && typeof p.usAqi === 'number'
  );
  const pool =
    daytime.length >= 3
      ? daytime
      : points.filter((p) => typeof p.usAqi === 'number');

  if (pool.length < 2) return null;

  const windowSize = pool.length >= 3 ? 3 : 2;
  let bestStartIdx = 0;
  let bestAvg = Number.POSITIVE_INFINITY;

  for (let i = 0; i <= pool.length - windowSize; i++) {
    let sum = 0;
    for (let j = 0; j < windowSize; j++) {
      sum += pool[i + j].usAqi ?? 0;
    }
    const avg = sum / windowSize;
    if (avg < bestAvg) {
      bestAvg = avg;
      bestStartIdx = i;
    }
  }

  const startPoint = pool[bestStartIdx];
  const endPoint = pool[bestStartIdx + windowSize - 1];
  const endHour24 = (endPoint.hour24 + 1) % 24;
  const endPeriod = endHour24 >= 12 ? 'PM' : 'AM';
  const endHour12 = endHour24 % 12 === 0 ? 12 : endHour24 % 12;
  const endLabel = `${endHour12} ${endPeriod}`;
  const roundedAvg = Math.round(bestAvg);

  return {
    startLabel: startPoint.hourLabel,
    endLabel,
    avgAqi: roundedAvg,
    isHighPollution: roundedAvg >= 151,
    summaryText: `${startPoint.hourLabel} – ${endLabel} (avg ~${roundedAvg} AQI)`,
  };
}

export async function fetchOpenMeteoHourly(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<OpenMeteoData> {
  const airUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${lat}&longitude=${lng}` +
    `&hourly=us_aqi,pm2_5,uv_index&timezone=auto&forecast_days=1`;

  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat}&longitude=${lng}` +
    `&hourly=wind_speed_10m,uv_index&timezone=auto&forecast_days=1`;

  const [airRes, weatherRes] = await Promise.all([
    fetch(airUrl, { signal }),
    fetch(weatherUrl, { signal }).catch(() => null),
  ]);

  if (!airRes.ok) {
    throw new Error(`Open-Meteo returned HTTP ${airRes.status}.`);
  }

  const airJson = (await airRes.json()) as OpenMeteoAirResponse;
  const weatherJson =
    weatherRes && weatherRes.ok
      ? ((await weatherRes.json()) as OpenMeteoWeatherResponse)
      : null;

  const times = airJson.hourly?.time ?? [];
  const usAqis = airJson.hourly?.us_aqi ?? [];
  const pm25s = airJson.hourly?.pm2_5 ?? [];
  const airUvs = airJson.hourly?.uv_index ?? [];
  const winds = weatherJson?.hourly?.wind_speed_10m ?? [];
  const weatherUvs = weatherJson?.hourly?.uv_index ?? [];

  const hourly: OpenMeteoHourlyPoint[] = times.map((timeIso, idx) => {
    const { label, hour24 } = formatHourLabel(timeIso);
    return {
      timeIso,
      hourLabel: label,
      hour24,
      usAqi: usAqis[idx] ?? null,
      pm25: pm25s[idx] ?? null,
      windSpeed: winds[idx] ?? null,
      uvIndex: weatherUvs[idx] ?? airUvs[idx] ?? null,
    };
  });

  const currentHour = new Date().getHours();
  const currentPoint =
    hourly.find((p) => p.hour24 === currentHour) ?? hourly[0] ?? null;

  return {
    hourly,
    bestWindow: computeBestOutdoorWindow(hourly),
    currentWindSpeed: currentPoint?.windSpeed ?? null,
    currentUvIndex: currentPoint?.uvIndex ?? null,
  };
}
