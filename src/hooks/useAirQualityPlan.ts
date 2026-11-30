'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveAirQualityPayload } from '@/lib/airQuality';
import { JUDGE_PRESETS, type JudgePreset } from '@/lib/presets';
import type { HouseholdProfile, PlanApiResponse, SurvivalPlan } from '@/lib/types';

export interface PlanErrorState {
  message: string;
  missingKey?: boolean;
}

async function requestCityAirQuality(
  city: string,
  forceRefresh: boolean,
  signal: AbortSignal
): Promise<LiveAirQualityPayload> {
  const res = await fetch(
    `/api/air-quality?city=${encodeURIComponent(city)}${forceRefresh ? '&refresh=1' : ''}`,
    { cache: 'no-store', signal }
  );
  const data = (await res.json()) as LiveAirQualityPayload & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to fetch live air quality data.');
  }
  return data;
}

export function useAirQualityPlan() {
  const [activePresetId, setActivePresetId] = useState<string>(JUDGE_PRESETS[0].id);
  const [cityInput, setCityInput] = useState<string>(JUDGE_PRESETS[0].city);
  const [profile, setProfile] = useState<HouseholdProfile>(JUDGE_PRESETS[0].profile);

  const [airQuality, setAirQuality] = useState<LiveAirQualityPayload | null>(null);
  const [aqLoading, setAqLoading] = useState<boolean>(true);
  const [aqError, setAqError] = useState<string | null>(null);

  const [plan, setPlan] = useState<SurvivalPlan | null>(null);
  const [planMeta, setPlanMeta] = useState<{ model: string; generatedAt: string } | null>(null);
  const [planLoading, setPlanLoading] = useState<boolean>(false);
  const [planError, setPlanError] = useState<PlanErrorState | null>(null);

  const planAbortRef = useRef<AbortController | null>(null);
  const aqAbortRef = useRef<AbortController | null>(null);

  const generatePlan = useCallback(
    async (aqData: LiveAirQualityPayload, targetProfile: HouseholdProfile) => {
      planAbortRef.current?.abort();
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
        if (err instanceof DOMException && err.name === 'AbortError') return;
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
      aqAbortRef.current?.abort();
      const controller = new AbortController();
      aqAbortRef.current = controller;

      setAqLoading(true);
      setAqError(null);

      try {
        const data = await requestCityAirQuality(city, forceRefresh, controller.signal);
        setAirQuality(data);
        setAqLoading(false);
        void generatePlan(data, targetProfile);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setAqLoading(false);
        setAqError(err instanceof Error ? err.message : 'Unable to reach Open-Meteo.');
      }
    },
    [generatePlan]
  );

  useEffect(() => {
    const controller = new AbortController();
    const initial = JUDGE_PRESETS[0];

    requestCityAirQuality(initial.city, false, controller.signal)
      .then((data) => {
        setAirQuality(data);
        setAqLoading(false);
        void generatePlan(data, initial.profile);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setAqLoading(false);
        setAqError(err instanceof Error ? err.message : 'Unable to reach Open-Meteo.');
      });

    return () => {
      controller.abort();
      aqAbortRef.current?.abort();
      planAbortRef.current?.abort();
    };
  }, [generatePlan]);

  const selectPreset = useCallback(
    (preset: JudgePreset) => {
      setActivePresetId(preset.id);
      setCityInput(preset.city);
      setProfile(preset.profile);
      void loadCityAndPlan(preset.city, preset.profile);
    },
    [loadCityAndPlan]
  );

  const submitCity = useCallback(
    (city: string) => {
      const cleaned = city.trim();
      if (!cleaned) return;
      setActivePresetId('');
      void loadCityAndPlan(cleaned, profile);
    },
    [loadCityAndPlan, profile]
  );

  const updateProfile = useCallback(
    (patch: Partial<HouseholdProfile>) => {
      const updated: HouseholdProfile = { ...profile, ...patch, label: undefined };
      setActivePresetId('');
      setProfile(updated);
      if (airQuality) {
        void generatePlan(airQuality, updated);
      }
    },
    [airQuality, generatePlan, profile]
  );

  return {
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
    refreshLive: () =>
      void loadCityAndPlan(airQuality?.location.name || cityInput || 'Noida', profile, true),
    regeneratePlan: () => airQuality && void generatePlan(airQuality, profile),
  };
}
