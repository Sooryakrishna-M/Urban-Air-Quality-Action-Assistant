'use client';

import React from 'react';
import { ArrowRight, Cpu, Home, Leaf, Sparkles } from 'lucide-react';
import type { PlanErrorState } from '@/hooks/useAirQualityPlan';
import type { HouseholdProfile, SurvivalPlan } from '@/lib/types';

interface SurvivalPlanSectionProps {
  plan: SurvivalPlan | null;
  planMeta: { model: string; generatedAt: string } | null;
  planLoading: boolean;
  planError: PlanErrorState | null;
  profile: HouseholdProfile;
  isSevere: boolean;
  isCritical: boolean;
  canRegenerate: boolean;
  onRegenerate: () => void;
}

export function SurvivalPlanSection({
  plan,
  planMeta,
  planLoading,
  planError,
  profile,
  isSevere,
  isCritical,
  canRegenerate,
  onRegenerate,
}: SurvivalPlanSectionProps) {
  return (
    <section
      aria-label="Personalized Household Survival Plan"
      aria-live="polite"
      className="space-y-6 rounded-xl border border-[#2b2b2e] bg-[#161618] p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2b2b2e] pb-5">
        <div className="flex items-start gap-3">
          <Sparkles aria-hidden="true" className="mt-1 h-6 w-6 shrink-0 text-[#f3f3f1]" />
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
          onClick={onRegenerate}
          disabled={!canRegenerate || planLoading}
          className="inline-flex items-center gap-2 rounded-lg bg-[#f3f3f1] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#0d0d0e] transition hover:bg-white disabled:opacity-50"
        >
          <Cpu aria-hidden="true" className={`h-4 w-4 ${planLoading ? 'animate-pulse' : ''}`} />
          <span>{planLoading ? 'Synthesizing...' : 'Regenerate Plan'}</span>
        </button>
      </div>

      {planLoading && (
        <div className="grid gap-4 md:grid-cols-3" aria-label="Loading personalized survival plan">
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
          role="alert"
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

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="mb-4 flex items-center gap-2.5">
                <Home aria-hidden="true" className="h-5 w-5 text-[#f3f3f1]" />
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
                <Leaf aria-hidden="true" className="h-5 w-5 text-[#f3f3f1]" />
                <h3 className="font-display text-xl font-bold tracking-tight text-[#f3f3f1]">
                  Commute Emission Swap
                </h3>
              </div>
              <div className="flex h-[calc(100%-2.25rem)] flex-col justify-between rounded-xl border border-[#3f3f46] bg-[#0d0d0e] p-5 text-[#f3f3f1]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-sm">
                    <span className="text-[#a1a1aa] line-through">{plan.commuteSwap.from}</span>
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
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
  );
}
