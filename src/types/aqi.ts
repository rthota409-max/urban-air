export interface WaqiAttribution {
  url: string;
  name: string;
  logo?: string;
}

export interface WaqiCity {
  geo: [number, number];
  name: string;
  url: string;
  location?: string;
}

export interface WaqiIaqiMetric {
  v: number;
}

export interface WaqiForecastDay {
  avg: number;
  day: string;
  max: number;
  min: number;
}

export interface WaqiData {
  aqi: number | '-';
  idx: number;
  attributions: WaqiAttribution[];
  city: WaqiCity;
  dominentpol?: string;
  iaqi: Record<string, WaqiIaqiMetric | undefined>;
  time: {
    s: string;
    tz: string;
    v: number;
    iso: string;
  };
  forecast?: {
    daily?: {
      pm25?: WaqiForecastDay[];
      pm10?: WaqiForecastDay[];
      o3?: WaqiForecastDay[];
      uvi?: WaqiForecastDay[];
    };
  };
}

export interface WaqiApiResponse {
  status: 'ok' | 'error';
  data: WaqiData | string;
}

export interface AqiFetchResult {
  data: WaqiData;
  sourceMode: 'coordinates' | 'ip';
}

export type AqiStandard = 'us_epa' | 'india_naqi';

export interface OpenMeteoHourlyPoint {
  timeIso: string;
  hourLabel: string;
  hour24: number;
  usAqi: number | null;
  pm25: number | null;
  windSpeed: number | null;
  uvIndex: number | null;
}

export interface BestOutdoorWindow {
  startLabel: string;
  endLabel: string;
  avgAqi: number;
  isHighPollution: boolean;
  summaryText: string;
}

export interface OpenMeteoData {
  hourly: OpenMeteoHourlyPoint[];
  bestWindow: BestOutdoorWindow | null;
  currentWindSpeed: number | null;
  currentUvIndex: number | null;
}
