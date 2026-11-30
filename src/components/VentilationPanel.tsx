'use client';

import React from 'react';
import { Activity, MapPin, ShieldAlert } from 'lucide-react';
import type { LiveAirQualityPayload } from '@/lib/airQuality';

interface VentilationPanelProps {
  airQuality: LiveAirQualityPayload | null;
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

export function VentilationPanel({ airQuality }: VentilationPanelProps) {
  const isSevere = (airQuality?.current.aqi ?? 0) > 200;
  const isCritical = airQuality?.grap.isCritical ?? false;
  const windowStartH = airQuality ? parseWindowStartHour(airQuality.ventilationWindow.startTime) : -1;
  const maxHourlyPm25 = airQuality
    ? Math.max(10, ...airQuality.hourly.map((h) => h.pm25))
    : 100;

  return (
    <div className="flex flex-col justify-between gap-4" aria-live="polite">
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
                aria-hidden="true"
                className={`h-6 w-6 ${isCritical ? 'text-white' : 'text-[#EF4444]'}`}
              />
            ) : (
              <Activity aria-hidden="true" className="h-6 w-6 text-[#f3f3f1]" />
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
              <MapPin aria-hidden="true" className="h-4 w-4" />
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

        {airQuality && airQuality.hourly.length > 0 && (
          <div className="mt-4 border-t border-[#2b2b2e] pt-3.5">
            <div className="mb-2 flex items-center justify-between font-mono text-xs uppercase tracking-wider text-[#a1a1aa]">
              <span>24h Hourly PM2.5 Forecast (IST)</span>
              <span>White Bars = Best 2h Window</span>
            </div>
            <div
              role="img"
              aria-label={`24-hour PM2.5 bar chart for ${airQuality.location.name}. Peak PM2.5 is ${maxHourlyPm25} µg/m³. Best daytime window is ${airQuality.ventilationWindow.startTime} to ${airQuality.ventilationWindow.endTime} averaging ${airQuality.ventilationWindow.avgPm25} µg/m³.`}
              className="flex h-16 items-end gap-1"
            >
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
  );
}
