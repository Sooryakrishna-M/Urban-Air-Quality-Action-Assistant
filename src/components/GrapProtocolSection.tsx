'use client';

import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { GrapInfo } from '@/lib/grap';

interface GrapProtocolSectionProps {
  grap: GrapInfo;
}

export function GrapProtocolSection({ grap }: GrapProtocolSectionProps) {
  return (
    <section
      aria-label="Active GRAP Protocol and Civic Measures"
      className={`rounded-xl border p-6 sm:p-8 ${
        grap.isCritical
          ? 'border-[#DC2626] bg-[#161618]'
          : grap.isSevere
          ? 'border-[#DC2626]/70 bg-[#161618]'
          : 'border-[#2b2b2e] bg-[#161618]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2b2b2e] pb-5">
        <div className="flex items-start gap-3">
          <ShieldAlert
            aria-hidden="true"
            className={`mt-1 h-7 w-7 shrink-0 ${
              grap.isSevere ? 'text-[#EF4444]' : 'text-[#f3f3f1]'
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
            grap.isCritical
              ? 'border-[#DC2626] bg-[#DC2626] text-white'
              : grap.isSevere
              ? 'border-[#EF4444] bg-[#1e1e21] text-[#EF4444]'
              : 'border-[#3f3f46] bg-[#1e1e21] text-[#f3f3f1]'
          }`}
        >
          {grap.stageLabel} · {grap.category}
        </span>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {grap.officialMeasures.map((measure, idx) => (
          <div
            key={measure}
            className="flex flex-col justify-between rounded-xl border border-[#2b2b2e] bg-[#1e1e21] p-5"
          >
            <span
              className={`font-mono text-xs font-semibold uppercase tracking-wider ${
                grap.isSevere ? 'text-[#EF4444]' : 'text-[#a1a1aa]'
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
  );
}
