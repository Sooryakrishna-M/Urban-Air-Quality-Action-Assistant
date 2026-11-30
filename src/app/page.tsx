'use client';

import React from 'react';
import { AlertTriangle, Clock, RefreshCw, Wind } from 'lucide-react';
import { GrapProtocolSection } from '@/components/GrapProtocolSection';
import { PresetsAndControls } from '@/components/PresetsAndControls';
import { SmogLungsVisual } from '@/components/SmogLungsVisual';
import { SurvivalPlanSection } from '@/components/SurvivalPlanSection';
import { VentilationPanel } from '@/components/VentilationPanel';
import { useAirQualityPlan } from '@/hooks/useAirQualityPlan';
import { formatReadingTime } from '@/lib/presets';

export default function HomePage() {
  const {
    activePresetId,
    cityInput,
    setCityInput,
    profile,
    airQuality,
    aqLoading,
    aqError,
    plan,
    planMeta,
    planLoading,
    planError,
    selectPreset,
    submitCity,
    updateProfile,
    refreshLive,
    regeneratePlan,
  } = useAirQualityPlan();

  const isSevere = (airQuality?.current.aqi ?? 0) > 200;
  const isCritical = airQuality?.grap.isCritical ?? false;

  return (
    <div className="min-h-screen bg-[#0d0d0e] text-[#f3f3f1]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#f3f3f1] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-semibold focus:text-[#0d0d0e]"
      >
        Skip to main content
      </a>

      {/* Top Dark Gray Sticky Masthead */}
      <header className="sticky top-0 z-30 border-b border-[#2b2b2e] bg-[#0d0d0e]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f3f3f1] text-[#0d0d0e]">
              <Wind aria-hidden="true" className="h-5 w-5" />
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
              <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-[#f3f3f1]" />
              <span>{airQuality?.source ?? 'Open-Meteo Air Quality API'}</span>
            </div>
            {airQuality && (
              <div className="flex items-center gap-2 rounded-lg border border-[#2b2b2e] bg-[#161618] px-3.5 py-2 font-mono text-xs text-[#d4d4d8]">
                <Clock aria-hidden="true" className="h-4 w-4 text-[#a1a1aa]" />
                <span>{formatReadingTime(airQuality.current.readingTime)}</span>
              </div>
            )}
            <button
              type="button"
              onClick={refreshLive}
              disabled={aqLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#f3f3f1] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#0d0d0e] transition hover:bg-white disabled:opacity-50"
            >
              <RefreshCw
                aria-hidden="true"
                className={`h-4 w-4 ${aqLoading ? 'animate-spin' : ''}`}
              />
              <span>Sync Live</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {/* Bold Editorial Mission Hero */}
        <section
          aria-label="VayuGuard Overview"
          className="rounded-xl border border-[#2b2b2e] bg-[#161618] p-6 sm:p-8 lg:p-10"
        >
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#a1a1aa]">
            Live Smog Intelligence · India GRAP Protocol · Zero-Cost Household Defense
          </p>
          <h1 className="font-display mt-3 max-w-5xl text-[clamp(2.25rem,4.8vw,3.9rem)] font-bold leading-[1.02] tracking-[-0.03em] text-[#f3f3f1]">
            TURN RAW AQI NUMBERS INTO AN HOUR-BY-HOUR HOUSEHOLD SURVIVAL PLAN.
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#d4d4d8] sm:text-lg">
            Most air quality apps just show a scary number.{' '}
            <strong className="font-semibold text-[#f3f3f1]">VayuGuard</strong> reads live
            Open-Meteo particulate data for any Indian city, maps it to official{' '}
            <strong className="font-semibold text-[#f3f3f1]">GRAP Stages I–IV</strong>, calculates
            the exact 2-hour daytime window to safely open windows, and tailors daily routines and
            budget indoor hacks to your family.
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

        <PresetsAndControls
          activePresetId={activePresetId}
          cityInput={cityInput}
          aqLoading={aqLoading}
          profile={profile}
          onSelectPreset={selectPreset}
          onCityInputChange={setCityInput}
          onCitySubmit={(e) => {
            e.preventDefault();
            submitCity(cityInput);
          }}
          onProfileUpdate={updateProfile}
        />

        {aqError && (
          <div
            role="alert"
            className="flex items-center gap-3 rounded-xl border border-[#DC2626] bg-[#161618] p-4 text-base text-[#EF4444]"
          >
            <AlertTriangle aria-hidden="true" className="h-5 w-5 shrink-0" />
            <span>{aqError}</span>
          </div>
        )}

        {/* Split Hero: Dynamic Smog Lungs + Live Metrics & Ventilation Window */}
        <section aria-label="Live Air Quality Telemetry" className="grid gap-6 lg:grid-cols-12">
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

          <div className="lg:col-span-7">
            <VentilationPanel airQuality={airQuality} />
          </div>
        </section>

        {airQuality && <GrapProtocolSection grap={airQuality.grap} />}

        <SurvivalPlanSection
          plan={plan}
          planMeta={planMeta}
          planLoading={planLoading}
          planError={planError}
          profile={profile}
          isSevere={isSevere}
          isCritical={isCritical}
          canRegenerate={Boolean(airQuality)}
          onRegenerate={regeneratePlan}
        />
      </main>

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
