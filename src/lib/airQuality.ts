import { computeCpcbAqi, mapAqiToGrap, type GrapInfo } from './grap';
import { findSafeVentilationWindow, type VentilationWindow } from './ventilation';

export interface HourlyPoint {
  time: string;
  hourLabel: string;
  pm25: number;
  pm10: number;
  usAqi: number;
  cpcbAqi: number;
}

export interface LiveAirQualityPayload {
  location: {
    name: string;
    state: string;
    country: string;
    latitude: number;
    longitude: number;
  };
  current: {
    aqi: number;
    usAqi: number;
    pm25: number;
    pm10: number;
    readingTime: string;
    timezone: string;
  };
  grap: GrapInfo;
  ventilationWindow: VentilationWindow;
  hourly: HourlyPoint[];
  source: string;
  fetchedAt: string;
}

interface OpenMeteoGeoResult {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

interface OpenMeteoAirQualityResponse {
  timezone: string;
  current: {
    time: string;
    pm10: number;
    pm2_5: number;
    us_aqi: number;
  };
  hourly: {
    time: string[];
    pm10: Array<number | null>;
    pm2_5: Array<number | null>;
    us_aqi: Array<number | null>;
  };
}

// Static geography cache (lat/lon never change; saves a ~2s geocoding roundtrip)
const MAX_CACHE_ENTRIES = 100;
const geoCache = new Map<string, OpenMeteoGeoResult>([
  ['noida', { name: 'Noida', admin1: 'Uttar Pradesh', country: 'India', latitude: 28.58, longitude: 77.33 }],
  ['mumbai', { name: 'Mumbai', admin1: 'Maharashtra', country: 'India', latitude: 19.07283, longitude: 72.88261 }],
  ['kolkata', { name: 'Kolkata', admin1: 'West Bengal', country: 'India', latitude: 22.56263, longitude: 88.36304 }],
  ['delhi', { name: 'Delhi', admin1: 'Delhi', country: 'India', latitude: 28.65195, longitude: 77.23149 }],
  ['bengaluru', { name: 'Bengaluru', admin1: 'Karnataka', country: 'India', latitude: 12.97194, longitude: 77.59369 }],
]);

// Short 60s in-memory cache for live Open-Meteo payloads (bypassed when forceRefresh=true)
const AQI_CACHE_TTL_MS = 60_000;
const aqCache = new Map<string, { expiresAt: number; payload: LiveAirQualityPayload }>();

function setBounded<K, V>(map: Map<K, V>, key: K, value: V) {
  if (map.size >= MAX_CACHE_ENTRIES && !map.has(key)) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

function formatHourShort(isoLocal: string): string {
  const match = /T(\d{2}):\d{2}/.exec(isoLocal);
  if (!match) return isoLocal;
  const h = Number(match[1]);
  const suffix = h >= 12 ? 'p' : 'a';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${suffix}`;
}

export async function fetchCityAirQuality(
  cityQuery: string,
  forceRefresh = false
): Promise<LiveAirQualityPayload> {
  const trimmed = cityQuery.trim();
  if (!trimmed) {
    throw new Error('City name is required.');
  }

  const cacheKey = trimmed.toLowerCase();
  if (!forceRefresh) {
    const cached = aqCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }
  }

  let match = geoCache.get(cacheKey);
  if (!match) {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      trimmed
    )}&count=5&countryCode=IN`;

    const geoRes = await fetch(geoUrl, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    });
    if (!geoRes.ok) {
      throw new Error(`Open-Meteo Geocoding failed (${geoRes.status}).`);
    }

    const geoData = (await geoRes.json()) as { results?: OpenMeteoGeoResult[] };
    match = geoData.results?.[0];
    if (!match) {
      throw new Error(
        `No Indian city found matching "${trimmed}". Try Delhi, Noida, Mumbai, Kolkata, or Bengaluru.`
      );
    }
    setBounded(geoCache, cacheKey, match);
  }

  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${match.latitude}&longitude=${match.longitude}&current=pm10,pm2_5,us_aqi&hourly=pm10,pm2_5,us_aqi&timezone=Asia%2FKolkata&forecast_days=1`;

  const aqRes = await fetch(aqUrl, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
  });
  if (!aqRes.ok) {
    throw new Error(`Open-Meteo Air Quality API failed (${aqRes.status}).`);
  }

  const aqData = (await aqRes.json()) as OpenMeteoAirQualityResponse;
  if (!aqData.current || !aqData.hourly) {
    throw new Error('Incomplete air quality response from Open-Meteo.');
  }

  const pm25 = Number(aqData.current.pm2_5 ?? 0);
  const pm10 = Number(aqData.current.pm10 ?? 0);
  const usAqi = Math.round(Number(aqData.current.us_aqi ?? 0));
  const cpcbAqi = computeCpcbAqi(pm25, pm10, usAqi);

  const grap = mapAqiToGrap(cpcbAqi);
  const ventilationWindow = findSafeVentilationWindow(
    aqData.hourly.time ?? [],
    aqData.hourly.pm2_5 ?? []
  );

  const hourly: HourlyPoint[] = (aqData.hourly.time ?? []).map((time, idx) => {
    const hPm25 = Number(aqData.hourly.pm2_5?.[idx] ?? 0);
    const hPm10 = Number(aqData.hourly.pm10?.[idx] ?? 0);
    const hUsAqi = Math.round(Number(aqData.hourly.us_aqi?.[idx] ?? 0));
    return {
      time,
      hourLabel: formatHourShort(time),
      pm25: Math.round(hPm25 * 10) / 10,
      pm10: Math.round(hPm10 * 10) / 10,
      usAqi: hUsAqi,
      cpcbAqi: computeCpcbAqi(hPm25, hPm10, hUsAqi),
    };
  });

  const payload: LiveAirQualityPayload = {
    location: {
      name: match.name,
      state: match.admin1 ?? 'India',
      country: match.country ?? 'India',
      latitude: match.latitude,
      longitude: match.longitude,
    },
    current: {
      aqi: cpcbAqi,
      usAqi,
      pm25: Math.round(pm25 * 10) / 10,
      pm10: Math.round(pm10 * 10) / 10,
      readingTime: aqData.current.time,
      timezone: aqData.timezone || 'Asia/Kolkata',
    },
    grap,
    ventilationWindow,
    hourly,
    source: 'Open-Meteo Air Quality API',
    fetchedAt: new Date().toISOString(),
  };

  setBounded(aqCache, cacheKey, { expiresAt: Date.now() + AQI_CACHE_TTL_MS, payload });
  return payload;
}
