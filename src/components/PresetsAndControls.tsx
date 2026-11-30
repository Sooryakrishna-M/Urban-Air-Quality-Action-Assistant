'use client';

import React from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { JUDGE_PRESETS, type JudgePreset } from '@/lib/presets';
import type { HouseholdProfile } from '@/lib/types';

interface PresetsAndControlsProps {
  activePresetId: string;
  cityInput: string;
  aqLoading: boolean;
  profile: HouseholdProfile;
  onSelectPreset: (preset: JudgePreset) => void;
  onCityInputChange: (value: string) => void;
  onCitySubmit: (e: React.FormEvent) => void;
  onProfileUpdate: (patch: Partial<HouseholdProfile>) => void;
}

export function PresetsAndControls({
  activePresetId,
  cityInput,
  aqLoading,
  profile,
  onSelectPreset,
  onCityInputChange,
  onCitySubmit,
  onProfileUpdate,
}: PresetsAndControlsProps) {
  return (
    <>
      <section
        aria-label="One-Click Household Scenarios"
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
                aria-pressed={active}
                onClick={() => onSelectPreset(preset)}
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
                    aria-hidden="true"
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

      <section
        aria-label="City Search and Household Profile Controls"
        className="grid gap-4 rounded-xl border border-[#2b2b2e] bg-[#161618] p-5 lg:grid-cols-12"
      >
        <form onSubmit={onCitySubmit} className="flex gap-2.5 lg:col-span-5">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#a1a1aa]"
            />
            <input
              type="text"
              value={cityInput}
              onChange={(e) => onCityInputChange(e.target.value)}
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
            aria-pressed={profile.hasPurifier}
            onClick={() => onProfileUpdate({ hasPurifier: !profile.hasPurifier })}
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
            aria-pressed={profile.budgetMode}
            onClick={() => onProfileUpdate({ budgetMode: !profile.budgetMode })}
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
            aria-pressed={profile.hasRespiratoryRisk}
            onClick={() => onProfileUpdate({ hasRespiratoryRisk: !profile.hasRespiratoryRisk })}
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
              onProfileUpdate({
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
    </>
  );
}
