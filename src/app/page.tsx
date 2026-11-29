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
    async (city: string, targetProfile: HouseholdProfile, forceRefresh = false) => {
      setAqLoading(true);
      setAqError(null);

      try {
        const res = await fetch(
          `/api/air-quality?city=${encodeURIComponent(city)}${forceRefresh ? '&refresh=1' : ''}`,
          { cache: 'no-store' }
        );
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
    <div className="min-h-screen bg-[#0d0d0e] text-[#f3f3f1]">
      {/* Top Dark Gray Sticky Masthead */}
      <header className="sticky top-0 z-30 border-b border-[#2b2b2e] bg-[#0d0d0e]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f3f3f1] text-[#0d0d0e]">
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-display text-xl font-bold tracking-tight uppercase">
                  VayuGuard
                </span>
                <span className="rounded border border-[#2b2b2e] bg-[#161618] px-2 py-0.5 font-mono text-xs font-medium uppercase tracking-wider text-[#a1a1aa]">
                  GRAP-Aware
                </span>
              </div>
              <p className="text-sm text-[#a1a1aa]">
                Urban Air Quality Action Assistant · India
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-lg border border-[#2b2b2e] bg-[#161618] px-3.5 py-2 font-mono text-xs text-[#d4d4d8]">
              <span className="inline-block h-2 w-2 rounded-full bg-[#f3f3f1]" />
              <span>{airQuality?.source ?? 'Open-Meteo Air Quality API'}</span>
            </div>
            {airQuality && (
              <div className="flex items-center gap-2 rounded-lg border border-[#2b2b2e] bg-[#161618] px-3.5 py-2 font-mono text-xs text-[#d4d4d8]">
                <Clock className="h-4 w-4 text-[#a1a1aa]" />
                <span>{formatReadingTime(airQuality.current.readingTime)}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() =>
                loadCityAndPlan(airQuality?.location.name || cityInput || 'Noida', profile, true)
              }
              disabled={aqLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#f3f3f1] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#0d0d0e] transition hover:bg-white disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${aqLoading ? 'animate-spin' : ''}`} />
              <span>Sync Live</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* Bold Editorial Mission Hero (explains the core idea immediately) */}
        <section className="rounded-xl border border-[#2b2b2e] bg-[#161618] p-6 sm:p-8 lg:p-10">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#a1a1aa]">
            Live Smog Intelligence · India GRAP Protocol · Zero-Cost Household Defense
          </p>
          <h1 className="font-display mt-3 max-w-5xl text-[clamp(2.25rem,4.8vw,3.9rem)] font-bold leading-[1.02] tracking-[-0.03em] text-[#f3f3f1]">
            TURN RAW AQI NUMBERS INTO AN HOUR-BY-HOUR HOUSEHOLD SURVIVAL PLAN.
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#d4d4d8] sm:text-lg">
            Most air quality apps just show a scary number. <strong className="font-semibold text-[#f3f3f1]">VayuGuard</strong> reads live Open-Meteo particulate data for any Indian city, maps it to official <strong className="font-semibold text-[#f3f3f1]">GRAP Stages I–IV</strong>, calculates the exact 2-hour daytime window to safely open windows, and tailors daily routines and budget indoor hacks to your family.
          </p>

          <div className="mt-7 grid gap-4 border-t border-[#2b2b2e] pt-6 md:grid-cols-3">
            <div className="rounded-lg border border-[#2b2b2e] bg-[#1e1e21] p-4">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#a1a1aa]">
                01 / Live GRAP Severity
              </span>
              <p className="mt-1.5 text-base font-medium text-[#f3f3f1]">
                Real-time PM2.5 &amp; PM10 converted to CPCB Indian AQI and GRAP Stages I–IV.
              </p>
            </div>
            <div className="rounded-lg border border-[#2b2b2e] bg-[#1e1e21] p-4">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#a1a1aa]">
                02 / Safe Ventilation Window
              </span>
              <p className="mt-1.5 text-base font-medium text-[#f3f3f1]">
                Scans 24h forecasts to pinpoint the cleanest 2-hour window between 10 AM and 5 PM.
              </p>
            </div>
            <div className="rounded-lg border border-[#2b2b2e] bg-[#1e1e21] p-4">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#a1a1aa]">
                03 / Tailored AI Survival Guide
              </span>
              <p className="mt-1.5 text-base font-medium text-[#f3f3f1]">
                Morning, afternoon &amp; evening actions plus purifier-optional IAQ hacks &amp; commute swaps.
              </p>
            </div>
          </div>
        </section>

        {/* One-Click Judge Presets */}
        <section
          aria-label="One-Click Judge Presets"
          className="rounded-xl border border-[#2b2b2e] bg-[#161618] p-5 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold tracking-tight text-[#f3f3f1] sm:text-2xl">
              One-Click Household Scenarios
            </h2>
            <span className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
              Live telemetry · Zero mocked AQI
            </span>
          </div>
          <div className="grid gap-3.5 md:grid-cols-3">
            {JUDGE_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetSelect(preset)}
                  className={`flex flex-col items-start justify-between rounded-lg border p-4.5 text-left transition ${
                    active
                      ? 'border-[#f3f3f1] bg-[#f3f3f1] text-[#0d0d0e]'
                      : 'border-[#2b2b2e] bg-[#1e1e21] text-[#f3f3f1] hover:border-[#71717a] hover:bg-[#232327]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-display text-base font-bold sm:text-lg">
                      {preset.label}
                    </span>
                    <ArrowRight
                      className={`h-5 w-5 shrink-0 ${active ? 'text-[#0d0d0e]' : 'text-[#a1a1aa]'}`}
                    />
                  </div>
                  <span
                    className={`mt-2 font-mono text-xs ${
                      active ? 'text-[#27272a]' : 'text-[#a1a1aa]'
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
        <section className="grid gap-4 rounded-xl border border-[#2b2b2e] bg-[#161618] p-5 lg:grid-cols-12">
          <form onSubmit={handleCitySubmit} className="flex gap-2.5 lg:col-span-5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#a1a1aa]" />
              <input
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                placeholder="Search Indian city (Delhi, Noida, Bengaluru...)"
                aria-label="Indian city name"
                className="h-11 w-full rounded-lg border border-[#2b2b2e] bg-[#0d0d0e] pr-3 pl-10 text-base text-[#f3f3f1] placeholder:text-[#71717a] focus:border-[#f3f3f1] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={aqLoading}
              className="h-11 rounded-lg bg-[#f3f3f1] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-[#0d0d0e] transition hover:bg-white disabled:opacity-50"
            >
              Fetch AQI
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2.5 lg:col-span-7 lg:justify-end">
            <button
              type="button"
              onClick={() => handleProfileUpdate({ hasPurifier: !profile.hasPurifier })}
              className={`h-10 rounded-lg border px-3.5 font-mono text-xs font-medium transition ${
                profile.hasPurifier
                  ? 'border-[#f3f3f1] bg-[#f3f3f1] text-[#0d0d0e]'
                  : 'border-[#2b2b2e] bg-[#1e1e21] text-[#d4d4d8] hover:border-[#71717a]'
              }`}
            >
              Purifier: {profile.hasPurifier ? 'YES' : 'NO'}
            </button>
            <button
              type="button"
              onClick={() => handleProfileUpdate({ budgetMode: !profile.budgetMode })}
              className={`h-10 rounded-lg border px-3.5 font-mono text-xs font-medium transition ${
                profile.budgetMode
                  ? 'border-[#f3f3f1] bg-[#f3f3f1] text-[#0d0d0e]'
                  : 'border-[#2b2b2e] bg-[#1e1e21] text-[#d4d4d8] hover:border-[#71717a]'
              }`}
            >
              Budget Mode: {profile.budgetMode ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => handleProfileUpdate({ hasRespiratoryRisk: !profile.hasRespiratoryRisk })}
              className={`h-10 rounded-lg border px-3.5 font-mono text-xs font-medium transition ${
                profile.hasRespiratoryRisk
                  ? 'border-[#f3f3f1] bg-[#f3f3f1] text-[#0d0d0e]'
                  : 'border-[#2b2b2e] bg-[#1e1e21] text-[#d4d4d8] hover:border-[#71717a]'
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
              className="h-10 rounded-lg border border-[#2b2b2e] bg-[#1e1e21] px-3 font-mono text-xs text-[#f3f3f1] focus:border-[#f3f3f1] focus:outline-none"
            >
              <option value="car_or_cab">Commute: Car / Cab</option>
              <option value="two_wheeler">Commute: Two-Wheeler</option>
              <option value="metro_bus">Commute: Metro / Bus</option>
              <option value="wfh">Commute: Work From Home</option>
            </select>
          </div>
        </section>

        {aqError && (
          <div className="flex items-center gap-3 rounded-xl border border-[#DC2626] bg-[#161618] p-4 text-base text-[#EF4444]">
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
              className={`rounded-xl border p-5 ${
                isCritical
                  ? 'border-[#DC2626] bg-[#DC2626] text-white'
                  : isSevere
                  ? 'border-[#DC2626] bg-[#161618] text-[#f3f3f1]'
                  : 'border-[#2b2b2e] bg-[#161618] text-[#f3f3f1]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {isSevere ? (
                    <ShieldAlert
                      className={`h-6 w-6 ${isCritical ? 'text-white' : 'text-[#EF4444]'}`}
                    />
                  ) : (
                    <Activity className="h-6 w-6 text-[#f3f3f1]" />
                  )}
                  <h2 className="font-display text-xl font-bold uppercase tracking-tight sm:text-2xl">
                    {airQuality?.grap.stageLabel ?? 'Loading GRAP Status'}
                  </h2>
                </div>
                {airQuality && (
                  <span
                    className={`flex items-center gap-1.5 font-mono text-xs ${
                      isCritical ? 'text-white/90' : 'text-[#a1a1aa]'
                    }`}
                  >
                    <MapPin className="h-4 w-4" />
                    {airQuality.location.name} ({airQuality.location.latitude.toFixed(2)},{' '}
                    {airQuality.location.longitude.toFixed(2)})
                  </span>
                )}
              </div>
              <p
                className={`mt-2.5 text-base leading-relaxed ${
                  isCritical ? 'text-white/95' : 'text-[#d4d4d8]'
                }`}
              >
                {airQuality?.grap.summary ?? 'Fetching live station telemetry from Open-Meteo...'}
              </p>
            </div>

            {/* 4 Live Telemetry Tiles */}
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
              <div className="rounded-xl border border-[#2b2b2e] bg-[#161618] p-4">
                <p className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
                  IN-AQI (CPCB)
                </p>
                <p
                  className={`font-display mt-1.5 text-4xl font-bold tabular-nums ${
                    isSevere ? 'text-[#EF4444]' : 'text-[#f3f3f1]'
                  }`}
                >
                  {airQuality ? airQuality.current.aqi : '—'}
                </p>
                <p className="mt-1 font-mono text-xs text-[#a1a1aa]">
                  {airQuality?.grap.category ?? '—'}
                </p>
              </div>

              <div className="rounded-xl border border-[#2b2b2e] bg-[#161618] p-4">
                <p className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
                  US AQI (Live)
                </p>
                <p className="font-display mt-1.5 text-4xl font-bold tabular-nums text-[#f3f3f1]">
                  {airQuality ? airQuality.current.usAqi : '—'}
                </p>
                <p className="mt-1 font-mono text-xs text-[#a1a1aa]">Open-Meteo</p>
              </div>

              <div className="rounded-xl border border-[#2b2b2e] bg-[#161618] p-4">
                <p className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
                  PM2.5 (µg/m³)
                </p>
                <p className="font-display mt-1.5 text-4xl font-bold tabular-nums text-[#f3f3f1]">
                  {airQuality ? airQuality.current.pm25 : '—'}
                </p>
                <p className="mt-1 font-mono text-xs text-[#a1a1aa]">Limit: 60 (24h)</p>
              </div>

              <div className="rounded-xl border border-[#2b2b2e] bg-[#161618] p-4">
                <p className="font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
                  PM10 (µg/m³)
                </p>
                <p className="font-display mt-1.5 text-4xl font-bold tabular-nums text-[#f3f3f1]">
                  {airQuality ? airQuality.current.pm10 : '—'}
                </p>
                <p className="mt-1 font-mono text-xs text-[#a1a1aa]">Limit: 100 (24h)</p>
              </div>
            </div>

            {/* Safe Ventilation Window Banner + 24h Hourly PM2.5 Strip */}
            <div className="rounded-xl border border-[#2b2b2e] bg-[#161618] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                    Safe Ventilation Window (10 AM – 5 PM Scan)
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                    <span className="font-display text-3xl font-bold text-[#f3f3f1]">
                      {airQuality
                        ? `${airQuality.ventilationWindow.startTime} – ${airQuality.ventilationWindow.endTime}`
                        : 'Calculating...'}
                    </span>
                    {airQuality && (
                      <span className="font-mono text-sm text-[#a1a1aa]">
                        Window Avg PM2.5: {airQuality.ventilationWindow.avgPm25} µg/m³
                      </span>
                    )}
                  </div>
                </div>

                {airQuality && (
                  <span
                    className={`rounded-md border px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider ${
                      airQuality.ventilationWindow.status === 'Keep Sealed'
                        ? 'border-[#DC2626] bg-[#DC2626] text-white'
                        : airQuality.ventilationWindow.status === 'Caution'
                        ? 'border-[#3f3f46] bg-[#1e1e21] text-[#f3f3f1]'
                        : 'border-[#f3f3f1] bg-[#f3f3f1] text-[#0d0d0e]'
                    }`}
                  >
                    {airQuality.ventilationWindow.status}
                  </span>
                )}
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-[#d4d4d8]">
                {airQuality?.ventilationWindow.rationale}
              </p>

              {/* 24-Hour PM2.5 Forecast Bar Chart */}
              {airQuality && airQuality.hourly.length > 0 && (
                <div className="mt-4 border-t border-[#2b2b2e] pt-3.5">
                  <div className="mb-2 flex items-center justify-between font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
                    <span>24h Hourly PM2.5 Forecast (IST)</span>
                    <span>White Bars = Best 2h Window</span>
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
                          className="flex flex-1 flex-col items-center justify-end gap-1"
                        >
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t-sm transition-all ${
                              inWindow
                                ? 'bg-[#f3f3f1] ring-1 ring-[#f3f3f1]'
                                : point.cpcbAqi > 200
                                ? 'bg-[#DC2626]/80'
                                : 'bg-[#52525b]'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 flex justify-between font-mono text-xs text-[#a1a1aa]">
                    <span>12a</span>
                    <span>6a</span>
                    <span>12p</span>
                    <span>6p</span>
                    <span>11p</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Full-Width Prominent Active GRAP Protocol & Civic Measures Section */}
        {airQuality && (
          <section
            aria-label="Active GRAP Protocol and Civic Measures"
            className={`rounded-xl border p-6 sm:p-8 ${
              isCritical
                ? 'border-[#DC2626] bg-[#161618]'
                : isSevere
                ? 'border-[#DC2626]/70 bg-[#161618]'
                : 'border-[#2b2b2e] bg-[#161618]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2b2b2e] pb-5">
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className={`mt-1 h-7 w-7 shrink-0 ${
                    isSevere ? 'text-[#EF4444]' : 'text-[#f3f3f1]'
                  }`}
                />
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                    Deterministic Policy &amp; Enforcement Status
                  </p>
                  <h2 className="font-display mt-1 text-2xl font-bold tracking-tight text-[#f3f3f1] sm:text-3xl">
                    Active GRAP Protocol &amp; Civic Measures
                  </h2>
                </div>
              </div>

              <span
                className={`rounded-lg border px-4 py-2 font-mono text-sm font-bold uppercase tracking-wider ${
                  isCritical
                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                    : isSevere
                    ? 'border-[#EF4444] bg-[#1e1e21] text-[#EF4444]'
                    : 'border-[#3f3f46] bg-[#1e1e21] text-[#f3f3f1]'
                }`}
              >
                {airQuality.grap.stageLabel} · {airQuality.grap.category}
              </span>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {airQuality.grap.officialMeasures.map((measure, idx) => (
                <div
                  key={measure}
                  className="flex flex-col justify-between rounded-xl border border-[#2b2b2e] bg-[#1e1e21] p-5"
                >
                  <span
                    className={`font-mono text-xs font-semibold uppercase tracking-wider ${
                      isSevere ? 'text-[#EF4444]' : 'text-[#a1a1aa]'
                    }`}
                  >
                    Directive 0{idx + 1}
                  </span>
                  <p className="mt-2.5 text-base font-medium leading-relaxed text-[#f3f3f1] sm:text-lg">
                    {measure}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Gemini AI Survival Plan Section */}
        <section className="space-y-6 rounded-xl border border-[#2b2b2e] bg-[#161618] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2b2b2e] pb-5">
            <div className="flex items-start gap-3">
              <Sparkles className="mt-1 h-6 w-6 shrink-0 text-[#f3f3f1]" />
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#f3f3f1] sm:text-3xl">
                  Personalized Household Survival Plan
                </h2>
                <p className="mt-1 font-mono text-xs text-[#a1a1aa]">
                  Structured Reasoning via {planMeta?.model ?? 'Gemini Flash'} · Grounded Strictly in Live Open-Meteo Telemetry
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => airQuality && generatePlan(airQuality, profile)}
              disabled={!airQuality || planLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#f3f3f1] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#0d0d0e] transition hover:bg-white disabled:opacity-50"
            >
              <Cpu className={`h-4 w-4 ${planLoading ? 'animate-pulse' : ''}`} />
              <span>{planLoading ? 'Synthesizing...' : 'Regenerate Plan'}</span>
            </button>
          </div>

          {planLoading && (
            <div className="grid gap-4 md:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="animate-pulse rounded-xl border border-[#2b2b2e] bg-[#1e1e21] p-5"
                >
                  <div className="h-4 w-24 rounded bg-[#2b2b2e]" />
                  <div className="mt-4 h-6 w-3/4 rounded bg-[#2b2b2e]" />
                  <div className="mt-4 space-y-2.5">
                    <div className="h-3.5 w-full rounded bg-[#2b2b2e]" />
                    <div className="h-3.5 w-5/6 rounded bg-[#2b2b2e]" />
                    <div className="h-3.5 w-2/3 rounded bg-[#2b2b2e]" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!planLoading && planError && (
            <div
              className={`rounded-xl border p-5 text-base ${
                planError.missingKey
                  ? 'border-[#3f3f46] bg-[#1e1e21] text-[#f3f3f1]'
                  : 'border-[#DC2626] bg-[#1e1e21] text-[#EF4444]'
              }`}
            >
              <p className="font-display text-lg font-bold">
                {planError.missingKey
                  ? 'Gemini API Key Required for AI Survival Plan'
                  : 'Unable to Generate AI Plan'}
              </p>
              <p className="mt-1.5 font-mono text-sm text-[#d4d4d8]">{planError.message}</p>
            </div>
          )}

          {!planLoading && plan && (
            <div className="space-y-8">
              {/* Headline Alert */}
              <div
                className={`rounded-lg border border-[#2b2b2e] border-l-4 bg-[#1e1e21] p-5 ${
                  isCritical || isSevere ? 'border-l-[#DC2626]' : 'border-l-[#f3f3f1]'
                }`}
              >
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                  Household Action Directive
                </p>
                <p className="font-display mt-1.5 text-xl font-bold leading-snug text-[#f3f3f1] sm:text-2xl">
                  {plan.headlineAlert}
                </p>
              </div>

              {/* Morning / Afternoon / Evening Schedule Cards */}
              <div>
                <h3 className="font-display mb-4 text-xl font-bold tracking-tight text-[#f3f3f1]">
                  Time-Blocked Daily Protocol
                </h3>
                <div className="grid gap-4 md:grid-cols-3">
                  {plan.schedule.map((block) => (
                    <article
                      key={block.timeBlock}
                      className="flex flex-col justify-between rounded-xl border border-[#2b2b2e] bg-[#1e1e21] p-5"
                    >
                      <div>
                        <span className="inline-block rounded border border-[#3f3f46] bg-[#161618] px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-[#f3f3f1]">
                          {block.timeBlock}
                        </span>
                        <h4 className="font-display mt-3 text-lg font-bold leading-snug text-[#f3f3f1]">
                          {block.actionTitle}
                        </h4>
                        <p className="mt-2.5 text-base leading-relaxed text-[#d4d4d8]">
                          {block.recommendation}
                        </p>
                      </div>

                      <div className="mt-5 space-y-2.5 border-t border-[#2b2b2e] pt-4 text-sm">
                        <div>
                          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#a1a1aa]">
                            Health Impact:{' '}
                          </span>
                          <span className="text-[#e4e4e7]">{block.healthImpact}</span>
                        </div>
                        <div>
                          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#a1a1aa]">
                            Emission Impact:{' '}
                          </span>
                          <span className="text-[#e4e4e7]">{block.emissionImpact}</span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>

              {/* Indoor Air Quality Hacks + Commute Swap */}
              <div className="grid gap-5 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <div className="mb-4 flex items-center gap-2.5">
                    <Home className="h-5 w-5 text-[#f3f3f1]" />
                    <h3 className="font-display text-xl font-bold tracking-tight text-[#f3f3f1]">
                      Indoor Air Quality Hacks ({profile.hasPurifier ? 'Purifier-Equipped' : 'Zero/Low-Cost Mode'})
                    </h3>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {plan.indoorHacks.map((hack) => (
                      <div
                        key={hack.title}
                        className="flex flex-col justify-between rounded-xl border border-[#2b2b2e] bg-[#1e1e21] p-4.5"
                      >
                        <div>
                          <h4 className="font-display text-base font-bold text-[#f3f3f1]">
                            {hack.title}
                          </h4>
                          <p className="mt-2 text-sm leading-relaxed text-[#d4d4d8]">
                            {hack.steps}
                          </p>
                        </div>
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#2b2b2e] pt-3 font-mono text-xs text-[#a1a1aa]">
                          <span>Cost: {hack.costEstimate}</span>
                          <span className="text-[#f3f3f1]">{hack.effectiveness}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-4">
                  <div className="mb-4 flex items-center gap-2.5">
                    <Leaf className="h-5 w-5 text-[#f3f3f1]" />
                    <h3 className="font-display text-xl font-bold tracking-tight text-[#f3f3f1]">
                      Commute Emission Swap
                    </h3>
                  </div>
                  <div className="flex h-[calc(100%-2.25rem)] flex-col justify-between rounded-xl border border-[#3f3f46] bg-[#0d0d0e] p-5 text-[#f3f3f1]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-sm">
                        <span className="text-[#a1a1aa] line-through">{plan.commuteSwap.from}</span>
                        <ArrowRight className="h-4 w-4" />
                        <span className="font-semibold text-[#f3f3f1]">{plan.commuteSwap.to}</span>
                      </div>
                      <p className="font-display mt-3 text-4xl font-bold tabular-nums">
                        -{plan.commuteSwap.estimatedCo2SavedKg} kg CO₂
                      </p>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#d4d4d8]">
                        {plan.commuteSwap.explanation}
                      </p>
                    </div>
                    {planMeta && (
                      <p className="mt-4 border-t border-[#2b2b2e] pt-3 font-mono text-xs text-[#a1a1aa]">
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
      <footer className="border-t border-[#2b2b2e] bg-[#0d0d0e] py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 font-mono text-xs text-[#a1a1aa] sm:px-6 lg:px-8">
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
