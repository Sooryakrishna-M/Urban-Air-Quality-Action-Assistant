'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock,
  Cpu,
  Home,
  Leaf,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Wind,
} from 'lucide-react';
import { SmogLungsVisual } from '@/components/SmogLungsVisual';
import type { LiveAirQualityPayload } from '@/lib/airQuality';
import type { HouseholdProfile, PlanApiResponse, SurvivalPlan } from '@/lib/types';

interface JudgePreset {
  id: string;
  label: string;
  sublabel: string;
  city: string;
  profile: HouseholdProfile;
}

const JUDGE_PRESETS: JudgePreset[] = [
  {
    id: 'noida-family',
    label: 'Noida — Family with Young Kids',
    sublabel: 'No Purifier · Budget Mode · Car/Cab',
    city: 'Noida',
    profile: {
      label: 'Noida — Family with Young Kids (No Purifier)',
      householdType: 'family_kids',
      hasPurifier: false,
      budgetMode: true,
      hasRespiratoryRisk: true,
      commuteMode: 'car_or_cab',
    },
  },
  {
    id: 'mumbai-commuter',
    label: 'Mumbai — Daily Office Commuter',
    sublabel: 'Has Purifier · Standard · Car/Cab',
    city: 'Mumbai',
    profile: {
      label: 'Mumbai — Daily Office Commuter (Has Purifier)',
      householdType: 'office_commuter',
      hasPurifier: true,
      budgetMode: false,
      hasRespiratoryRisk: false,
      commuteMode: 'car_or_cab',
    },
  },
  {
    id: 'kolkata-senior',
    label: 'Kolkata — Senior Citizen with Asthma',
    sublabel: 'Budget Mode · Respiratory Risk · Metro/Bus',
    city: 'Kolkata',
    profile: {
      label: 'Kolkata — Senior Citizen with Asthma (Budget Mode)',
      householdType: 'senior_asthma',
      hasPurifier: false,
      budgetMode: true,
      hasRespiratoryRisk: true,
      commuteMode: 'metro_bus',
    },
  },
];

function formatReadingTime(isoLocal: string): string {
  if (!isoLocal) return '—';
  const [datePart, timePart] = isoLocal.split('T');
  if (!timePart) return isoLocal;
  const [hourStr, minuteStr] = timePart.split(':');
  const h = Number(hourStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${datePart} · ${h12}:${minuteStr} ${suffix} IST`;
}

function parseHour24(isoLocal: string): number {
  const match = /T(\d{2}):\d{2}/.exec(isoLocal);
  return match ? Number(match[1]) : -1;
}

function parseWindowStartHour(startTimeLabel: string): number {
  const match = /^(\d{1,2}):00\s(AM|PM)$/i.exec(startTimeLabel.trim());
  if (!match) return -1;
  let h = Number(match[1]);
  const isPm = match[2].toUpperCase() === 'PM';
  if (isPm && h !== 12) h += 12;
  if (!isPm && h === 12) h = 0;
  return h;
}

export default function HomePage() {
  const [activePresetId, setActivePresetId] = useState<string>(JUDGE_PRESETS[0].id);
  const [cityInput, setCityInput] = useState<string>(JUDGE_PRESETS[0].city);
  const [profile, setProfile] = useState<HouseholdProfile>(JUDGE_PRESETS[0].profile);

  const [airQuality, setAirQuality] = useState<LiveAirQualityPayload | null>(null);
  const [aqLoading, setAqLoading] = useState<boolean>(true);
  const [aqError, setAqError] = useState<string | null>(null);

  const [plan, setPlan] = useState<SurvivalPlan | null>(null);
  const [planMeta, setPlanMeta] = useState<{ model: string; generatedAt: string } | null>(null);
  const [planLoading, setPlanLoading] = useState<boolean>(false);
  const [planError, setPlanError] = useState<{ message: string; missingKey?: boolean } | null>(null);

  const planAbortRef = useRef<AbortController | null>(null);

  const generatePlan = useCallback(
    async (aqData: LiveAirQualityPayload, targetProfile: HouseholdProfile) => {
      if (planAbortRef.current) {
        planAbortRef.current.abort();
      }
      const controller = new AbortController();
      planAbortRef.current = controller;

      setPlanLoading(true);
      setPlanError(null);

      try {
        const res = await fetch('/api/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ airQuality: aqData, profile: targetProfile }),
          signal: controller.signal,
        });

        const data = (await res.json()) as PlanApiResponse & {
          error?: string;
          missingKey?: boolean;
        };

        if (!res.ok) {
          setPlan(null);
          setPlanMeta(null);
          setPlanError({
            message: data.error || 'Unable to generate Gemini survival plan.',
            missingKey: data.missingKey,
          });
          return;
        }

        setPlan(data.plan);
        setPlanMeta({ model: data.model, generatedAt: data.generatedAt });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setPlanError({
          message: err instanceof Error ? err.message : 'Network error generating plan.',
        });
      } finally {
        setPlanLoading(false);
      }
    },
    []
  );

  const loadCityAndPlan = useCallback(
    async (city: string, targetProfile: HouseholdProfile) => {
      setAqLoading(true);
      setAqError(null);

      try {
        const res = await fetch(`/api/air-quality?city=${encodeURIComponent(city)}`, {
          cache: 'no-store',
        });
        const data = (await res.json()) as LiveAirQualityPayload & { error?: string };

        if (!res.ok) {
          throw new Error(data.error || 'Failed to fetch live air quality data.');
        }

        setAirQuality(data);
        setAqLoading(false);
        void generatePlan(data, targetProfile);
      } catch (err) {
        setAqLoading(false);
        setAqError(err instanceof Error ? err.message : 'Unable to reach Open-Meteo.');
      }
    },
    [generatePlan]
  );

  useEffect(() => {
    let active = true;
    const preset = JUDGE_PRESETS[0];

    fetch(`/api/air-quality?city=${encodeURIComponent(preset.city)}`, { cache: 'no-store' })
      .then(async (res) => {
        const data = (await res.json()) as LiveAirQualityPayload & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Failed to fetch live air quality data.');
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        setAirQuality(data);
        setAqLoading(false);
        void generatePlan(data, preset.profile);
      })
      .catch((err) => {
        if (!active) return;
        setAqLoading(false);
        setAqError(err instanceof Error ? err.message : 'Unable to reach Open-Meteo.');
      });

    return () => {
      active = false;
      planAbortRef.current?.abort();
    };
  }, [generatePlan]);

  const handlePresetSelect = (preset: JudgePreset) => {
    setActivePresetId(preset.id);
    setCityInput(preset.city);
    setProfile(preset.profile);
    void loadCityAndPlan(preset.city, preset.profile);
  };

  const handleCitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cityInput.trim();
    if (!cleaned) return;
    setActivePresetId('');
    void loadCityAndPlan(cleaned, profile);
  };

  const handleProfileUpdate = (patch: Partial<HouseholdProfile>) => {
    const updated: HouseholdProfile = { ...profile, ...patch, label: undefined };
    setActivePresetId('');
    setProfile(updated);
    if (airQuality) {
      void generatePlan(airQuality, updated);
    }
  };

  const isSevere = (airQuality?.current.aqi ?? 0) > 200;
  const isCritical = airQuality?.grap.isCritical ?? false;
  const windowStartH = airQuality ? parseWindowStartHour(airQuality.ventilationWindow.startTime) : -1;
  const maxHourlyPm25 = airQuality
    ? Math.max(10, ...airQuality.hourly.map((h) => h.pm25))
    : 100;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111111]">
      {/* Top Editorial Masthead */}
      <header className="border-b border-[#E4E4E7] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center bg-[#111111] text-white">
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight uppercase">VayuGuard</h1>
                <span className="border border-[#E4E4E7] bg-[#F4F4F5] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#52525B]">
                  GRAP-Aware
                </span>
              </div>
              <p className="text-xs text-[#52525B]">
                Urban Air Quality Action Assistant · India
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-2 border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 font-mono text-[11px] text-[#3F3F46]">
              <span className="inline-block h-2 w-2 rounded-full bg-[#111111]" />
              <span>Source: {airQuality?.source ?? 'Open-Meteo Air Quality API'}</span>
            </div>
            {airQuality && (
              <div className="flex items-center gap-1.5 border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 font-mono text-[11px] text-[#3F3F46]">
                <Clock className="h-3.5 w-3.5" />
                <span>{formatReadingTime(airQuality.current.readingTime)}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => loadCityAndPlan(airQuality?.location.name || cityInput || 'Noida', profile)}
              disabled={aqLoading}
              className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#111111] px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-wider text-white transition hover:bg-[#27272A] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${aqLoading ? 'animate-spin' : ''}`} />
              <span>Sync Live</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* One-Click Judge Presets */}
        <section aria-label="One-Click Judge Presets" className="border border-[#E4E4E7] bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#52525B]">
              One-Click Judge Presets — Hyper-Personalization Scenarios
            </span>
            <span className="font-mono text-[11px] text-[#71717A]">
              Live telemetry · Zero mocked AQI
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {JUDGE_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetSelect(preset)}
                  className={`flex flex-col items-start justify-between border p-3.5 text-left transition ${
                    active
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#111111] hover:border-[#111111] hover:bg-white'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{preset.label}</span>
                    <ArrowRight className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-[#71717A]'}`} />
                  </div>
                  <span
                    className={`mt-1.5 font-mono text-[11px] ${
                      active ? 'text-[#D4D4D8]' : 'text-[#52525B]'
                    }`}
                  >
                    {preset.sublabel}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* City Search & Household Controls */}
        <section className="grid gap-4 border border-[#E4E4E7] bg-white p-4 lg:grid-cols-12">
          <form onSubmit={handleCitySubmit} className="flex gap-2 lg:col-span-5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
              <input
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="Search Indian city (e.g. Delhi, Noida, Bengaluru)..."
                aria-label="Indian city name"
                className="h-10 w-full border border-[#E4E4E7] bg-[#FAFAFA] pr-3 pl-9 text-sm text-[#111111] placeholder:text-[#71717A] focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={aqLoading}
              className="h-10 border border-[#111111] bg-[#111111] px-4 font-mono text-xs font-medium uppercase tracking-wider text-white transition hover:bg-[#27272A] disabled:opacity-50"
            >
              Fetch AQI
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2 lg:col-span-7 lg:justify-end">
            <button
              type="button"
              onClick={() => handleProfileUpdate({ hasPurifier: !profile.hasPurifier })}
              className={`h-9 border px-3 font-mono text-xs transition ${
                profile.hasPurifier
                  ? 'border-[#111111] bg-[#111111] text-white'
                  : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46] hover:border-[#111111]'
              }`}
            >
              Purifier: {profile.hasPurifier ? 'YES' : 'NO'}
            </button>
            <button
              type="button"
              onClick={() => handleProfileUpdate({ budgetMode: !profile.budgetMode })}
              className={`h-9 border px-3 font-mono text-xs transition ${
                profile.budgetMode
                  ? 'border-[#111111] bg-[#111111] text-white'
                  : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46] hover:border-[#111111]'
              }`}
            >
              Budget Mode: {profile.budgetMode ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => handleProfileUpdate({ hasRespiratoryRisk: !profile.hasRespiratoryRisk })}
              className={`h-9 border px-3 font-mono text-xs transition ${
                profile.hasRespiratoryRisk
                  ? 'border-[#111111] bg-[#111111] text-white'
                  : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#3F3F46] hover:border-[#111111]'
              }`}
            >
              Sensitive Group: {profile.hasRespiratoryRisk ? 'YES' : 'NO'}
            </button>
            <select
              aria-label="Commute Mode"
              value={profile.commuteMode}
              onChange={(e) =>
                handleProfileUpdate({
                  commuteMode: e.target.value as HouseholdProfile['commuteMode'],
                })
              }
              className="h-9 border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 font-mono text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
            >
              <option value="car_or_cab">Commute: Car / Cab</option>
              <option value="two_wheeler">Commute: Two-Wheeler</option>
              <option value="metro_bus">Commute: Metro / Bus</option>
              <option value="wfh">Commute: Work From Home</option>
            </select>
          </div>
        </section>

        {aqError && (
          <div className="flex items-center gap-3 border border-[#DC2626] bg-white p-4 text-sm text-[#DC2626]">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>{aqError}</span>
          </div>
        )}

        {/* Split Hero: Dynamic Smog Lungs + Live Metrics & Ventilation Window */}
        <section className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SmogLungsVisual
              aqi={airQuality?.current.aqi ?? 0}
              pm25={airQuality?.current.pm25 ?? 0}
              grap={airQuality?.grap}
              cityLabel={
                airQuality
                  ? `${airQuality.location.name}, ${airQuality.location.state}`
                  : 'Fetching live data...'
              }
            />
          </div>

          <div className="flex flex-col justify-between gap-4 lg:col-span-7">
            {/* Severity Alert Banner */}
            <div
              className={`border p-4 ${
                isCritical
                  ? 'border-[#DC2626] bg-[#DC2626] text-white'
                  : isSevere
                  ? 'border-[#DC2626] bg-white text-[#111111]'
                  : 'border-[#E4E4E7] bg-white text-[#111111]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isSevere ? (
                    <ShieldAlert
                      className={`h-5 w-5 ${isCritical ? 'text-white' : 'text-[#DC2626]'}`}
                    />
                  ) : (
                    <Activity className="h-5 w-5 text-[#111111]" />
                  )}
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.12em]">
                    {airQuality?.grap.stageLabel ?? 'Loading GRAP Status'}
                  </span>
                </div>
                {airQuality && (
                  <span
                    className={`flex items-center gap-1 font-mono text-xs ${
                      isCritical ? 'text-white/90' : 'text-[#52525B]'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {airQuality.location.name} ({airQuality.location.latitude.toFixed(2)},{' '}
                    {airQuality.location.longitude.toFixed(2)})
                  </span>
                )}
              </div>
              <p className={`mt-2 text-sm ${isCritical ? 'text-white/95' : 'text-[#3F3F46]'}`}>
                {airQuality?.grap.summary ?? 'Fetching live station telemetry from Open-Meteo...'}
              </p>
            </div>

            {/* 4 Live Telemetry Tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="border border-[#E4E4E7] bg-white p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  IN-AQI (CPCB Eq.)
                </p>
                <p
                  className={`mt-1 font-mono text-3xl font-bold tabular-nums ${
                    isSevere ? 'text-[#DC2626]' : 'text-[#111111]'
                  }`}
                >
                  {airQuality ? airQuality.current.aqi : '—'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#52525B]">
                  {airQuality?.grap.category ?? '—'}
                </p>
              </div>

              <div className="border border-[#E4E4E7] bg-white p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  US AQI (Live)
                </p>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#111111]">
                  {airQuality ? airQuality.current.usAqi : '—'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#52525B]">Open-Meteo</p>
              </div>

              <div className="border border-[#E4E4E7] bg-white p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  PM2.5 (µg/m³)
                </p>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#111111]">
                  {airQuality ? airQuality.current.pm25 : '—'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#52525B]">Limit: 60 (24h)</p>
              </div>

              <div className="border border-[#E4E4E7] bg-white p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                  PM10 (µg/m³)
                </p>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#111111]">
                  {airQuality ? airQuality.current.pm10 : '—'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#52525B]">Limit: 100 (24h)</p>
              </div>
            </div>

            {/* Safe Ventilation Window Banner + 24h Hourly PM2.5 Strip */}
            <div className="border border-[#E4E4E7] bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#52525B]">
                    Deterministic Safe Ventilation Window (10 AM – 5 PM Scan)
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-3">
                    <span className="font-mono text-2xl font-bold text-[#111111]">
                      {airQuality
                        ? `${airQuality.ventilationWindow.startTime} – ${airQuality.ventilationWindow.endTime}`
                        : 'Calculating...'}
                    </span>
                    {airQuality && (
                      <span className="font-mono text-xs text-[#52525B]">
                        Window Avg PM2.5: {airQuality.ventilationWindow.avgPm25} µg/m³
                      </span>
                    )}
                  </div>
                </div>

                {airQuality && (
                  <span
                    className={`border px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-wider ${
                      airQuality.ventilationWindow.status === 'Keep Sealed'
                        ? 'border-[#DC2626] bg-[#DC2626] text-white'
                        : airQuality.ventilationWindow.status === 'Caution'
                        ? 'border-[#111111] bg-[#F4F4F5] text-[#111111]'
                        : 'border-[#111111] bg-[#111111] text-white'
                    }`}
                  >
                    {airQuality.ventilationWindow.status}
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#3F3F46]">
                {airQuality?.ventilationWindow.rationale}
              </p>

              {/* 24-Hour PM2.5 Forecast Bar Chart */}
              {airQuality && airQuality.hourly.length > 0 && (
                <div className="mt-4 border-t border-[#E4E4E7] pt-3">
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
                    <span>24h Hourly PM2.5 Forecast (IST)</span>
                    <span>Highlighted: Optimal 2h Window</span>
                  </div>
                  <div className="flex h-16 items-end gap-1">
                    {airQuality.hourly.map((point) => {
                      const h = parseHour24(point.time);
                      const inWindow =
                        windowStartH >= 0 && (h === windowStartH || h === windowStartH + 1);
                      const heightPct = Math.max(10, Math.round((point.pm25 / maxHourlyPm25) * 100));
                      return (
                        <div
                          key={point.time}
                          title={`${point.time} · PM2.5: ${point.pm25} µg/m³ · IN-AQI: ${point.cpcbAqi}`}
                          className="group flex flex-1 flex-col items-center justify-end gap-1"
                        >
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full transition-all ${
                              inWindow
                                ? 'bg-[#111111] ring-1 ring-[#111111] ring-offset-1'
                                : point.cpcbAqi > 200
                                ? 'bg-[#DC2626]/75'
                                : 'bg-[#D4D4D8]'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-1 flex justify-between font-mono text-[9px] text-[#71717A]">
                    <span>12a</span>
                    <span>6a</span>
                    <span>12p</span>
                    <span>6p</span>
                    <span>11p</span>
                  </div>
                </div>
              )}
            </div>

            {/* Official GRAP Measures */}
            {airQuality && (
              <div className="border border-[#E4E4E7] bg-white p-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#52525B]">
                  Active GRAP Protocol & Civic Measures
                </p>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {airQuality.grap.officialMeasures.map((measure) => (
                    <li
                      key={measure}
                      className="flex items-start gap-2 text-xs text-[#27272A]"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#111111]" />
                      <span>{measure}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Gemini AI Survival Plan Section */}
        <section className="space-y-4 border border-[#E4E4E7] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E7] pb-4">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-[#111111]" />
              <div>
                <h2 className="text-base font-bold tracking-tight uppercase">
                  Personalized Household Survival Plan
                </h2>
                <p className="font-mono text-[11px] text-[#52525B]">
                  Structured Reasoning via {planMeta?.model ?? 'Gemini Flash'} · Grounded Strictly in Live Open-Meteo Telemetry
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => airQuality && generatePlan(airQuality, profile)}
              disabled={!airQuality || planLoading}
              className="inline-flex items-center gap-2 border border-[#111111] bg-[#111111] px-3.5 py-2 font-mono text-xs font-medium uppercase tracking-wider text-white transition hover:bg-[#27272A] disabled:opacity-50"
            >
              <Cpu className={`h-3.5 w-3.5 ${planLoading ? 'animate-pulse' : ''}`} />
              <span>{planLoading ? 'Synthesizing...' : 'Regenerate Plan'}</span>
            </button>
          </div>

          {planLoading && (
            <div className="grid gap-4 md:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="animate-pulse border border-[#E4E4E7] bg-[#FAFAFA] p-4">
                  <div className="h-3 w-20 bg-[#E4E4E7]" />
                  <div className="mt-3 h-5 w-3/4 bg-[#E4E4E7]" />
                  <div className="mt-3 space-y-2">
                    <div className="h-3 w-full bg-[#E4E4E7]" />
                    <div className="h-3 w-5/6 bg-[#E4E4E7]" />
                    <div className="h-3 w-2/3 bg-[#E4E4E7]" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!planLoading && planError && (
            <div
              className={`border p-4 text-sm ${
                planError.missingKey
                  ? 'border-[#111111] bg-[#FAFAFA] text-[#111111]'
                  : 'border-[#DC2626] bg-white text-[#DC2626]'
              }`}
            >
              <p className="font-semibold">
                {planError.missingKey
                  ? 'Gemini API Key Required for AI Survival Plan'
                  : 'Unable to Generate AI Plan'}
              </p>
              <p className="mt-1 font-mono text-xs text-[#52525B]">{planError.message}</p>
            </div>
          )}

          {!planLoading && plan && (
            <div className="space-y-6">
              {/* Headline Alert */}
              <div
                className={`border-l-4 bg-[#FAFAFA] p-4 ${
                  isCritical || isSevere ? 'border-l-[#DC2626]' : 'border-l-[#111111]'
                }`}
              >
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#52525B]">
                  Household Action Directive
                </p>
                <p className="mt-1 text-base font-semibold text-[#111111]">
                  {plan.headlineAlert}
                </p>
              </div>

              {/* Morning / Afternoon / Evening Schedule Cards */}
              <div>
                <h3 className="mb-3 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#52525B]">
                  Time-Blocked Daily Protocol
                </h3>
                <div className="grid gap-4 md:grid-cols-3">
                  {plan.schedule.map((block) => (
                    <article
                      key={block.timeBlock}
                      className="flex flex-col justify-between border border-[#E4E4E7] bg-[#FAFAFA] p-4"
                    >
                      <div>
                        <span className="inline-block border border-[#111111] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#111111]">
                          {block.timeBlock}
                        </span>
                        <h4 className="mt-2.5 text-sm font-bold text-[#111111]">
                          {block.actionTitle}
                        </h4>
                        <p className="mt-2 text-xs leading-relaxed text-[#27272A]">
                          {block.recommendation}
                        </p>
                      </div>

                      <div className="mt-4 space-y-2 border-t border-[#E4E4E7] pt-3 text-xs">
                        <div>
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
                            Health Impact:{' '}
                          </span>
                          <span className="text-[#27272A]">{block.healthImpact}</span>
                        </div>
                        <div>
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
                            Emission Impact:{' '}
                          </span>
                          <span className="text-[#27272A]">{block.emissionImpact}</span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>

              {/* Indoor Air Quality Hacks + Commute Swap */}
              <div className="grid gap-4 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <div className="mb-3 flex items-center gap-2">
                    <Home className="h-4 w-4 text-[#111111]" />
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#52525B]">
                      Indoor Air Quality Hacks ({profile.hasPurifier ? 'Purifier-Equipped' : 'Zero/Low-Cost Mode'})
                    </h3>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {plan.indoorHacks.map((hack) => (
                      <div
                        key={hack.title}
                        className="flex flex-col justify-between border border-[#E4E4E7] bg-white p-3.5"
                      >
                        <div>
                          <h4 className="text-xs font-bold text-[#111111]">{hack.title}</h4>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#3F3F46]">
                            {hack.steps}
                          </p>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-[#E4E4E7] pt-2 font-mono text-[10px] text-[#52525B]">
                          <span>Cost: {hack.costEstimate}</span>
                          <span>{hack.effectiveness}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-4">
                  <div className="mb-3 flex items-center gap-2">
                    <Leaf className="h-4 w-4 text-[#111111]" />
                    <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#52525B]">
                      Commute Emission Swap
                    </h3>
                  </div>
                  <div className="flex h-[calc(100%-1.75rem)] flex-col justify-between border border-[#111111] bg-[#111111] p-4 text-white">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                        <span className="text-[#A1A1AA] line-through">{plan.commuteSwap.from}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                        <span className="font-semibold text-white">{plan.commuteSwap.to}</span>
                      </div>
                      <p className="mt-3 font-mono text-3xl font-bold tabular-nums">
                        -{plan.commuteSwap.estimatedCo2SavedKg} kg CO₂
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-[#D4D4D8]">
                        {plan.commuteSwap.explanation}
                      </p>
                    </div>
                    {planMeta && (
                      <p className="mt-4 border-t border-white/15 pt-2 font-mono text-[10px] text-[#A1A1AA]">
                        Model: {planMeta.model}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Transparent Data Attribution Footer */}
      <footer className="border-t border-[#E4E4E7] bg-white py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 font-mono text-[11px] text-[#52525B] sm:px-6 lg:px-8">
          <span>
            VayuGuard · Live telemetry from Open-Meteo Air Quality API &amp; Geocoding API
          </span>
          <span>
            {airQuality
              ? `Reading: ${formatReadingTime(airQuality.current.readingTime)} · Synced: ${new Date(
                  airQuality.fetchedAt
                ).toLocaleTimeString('en-IN', { hour12: true })}`
              : 'Awaiting live telemetry'}
          </span>
        </div>
      </footer>
    </div>
  );
}
