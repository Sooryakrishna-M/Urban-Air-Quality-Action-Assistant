'use client';

import React, { useId } from 'react';
import type { GrapInfo } from '@/lib/grap';

interface SmogLungsVisualProps {
  aqi: number;
  pm25: number;
  grap?: GrapInfo;
  cityLabel?: string;
}

interface SmogVisualMetrics {
  coveragePercent: number;
  /** Vertical offset in SVG units (0 = fills nearly whole lung, 230 = lifted above hills) */
  cloudTranslateY: number;
  darkCloudOpacity: number;
  midCloudOpacity: number;
  lightCloudOpacity: number;
  chimneyPlumeOpacity: number;
  birdOpacity: number;
  hillVisibility: number;
}

function getSmogMetrics(aqi: number): SmogVisualMetrics {
  const clamped = Math.max(0, Math.min(500, aqi));

  if (clamped <= 100) {
    // 0-100: Mostly olive-green hills & clear sky; minimal smoke from chimneys
    const t = clamped / 100;
    return {
      coveragePercent: Math.round(10 + t * 8),
      cloudTranslateY: 205 - t * 25,
      darkCloudOpacity: 0.12 + t * 0.1,
      midCloudOpacity: 0.25 + t * 0.15,
      lightCloudOpacity: 0.45 + t * 0.15,
      chimneyPlumeOpacity: 0.35 + t * 0.2,
      birdOpacity: 0.92,
      hillVisibility: 1,
    };
  }

  if (clamped <= 200) {
    // 101-200: Smog clouds cover ~40% of upper lungs
    const t = (clamped - 100) / 100;
    return {
      coveragePercent: Math.round(35 + t * 10),
      cloudTranslateY: 145 - t * 25,
      darkCloudOpacity: 0.32 + t * 0.18,
      midCloudOpacity: 0.55 + t * 0.15,
      lightCloudOpacity: 0.72 + t * 0.1,
      chimneyPlumeOpacity: 0.6 + t * 0.15,
      birdOpacity: 0.75 - t * 0.15,
      hillVisibility: 0.95,
    };
  }

  if (clamped <= 300) {
    // 201-300 (GRAP Stage I): Smog clouds cover ~65% of lungs
    const t = (clamped - 200) / 100;
    return {
      coveragePercent: Math.round(60 + t * 10),
      cloudTranslateY: 95 - t * 28,
      darkCloudOpacity: 0.62 + t * 0.16,
      midCloudOpacity: 0.78 + t * 0.1,
      lightCloudOpacity: 0.88,
      chimneyPlumeOpacity: 0.8 + t * 0.1,
      birdOpacity: 0.52 - t * 0.18,
      hillVisibility: 0.85,
    };
  }

  // 301-500+ (GRAP Stage II-IV): Dense dark-gray smog fills 85-95% of lungs
  const t = Math.min(1, (clamped - 300) / 200);
  return {
    coveragePercent: Math.round(85 + t * 10),
    cloudTranslateY: 42 - t * 34,
    darkCloudOpacity: 0.88 + t * 0.1,
    midCloudOpacity: 0.92 + t * 0.06,
    lightCloudOpacity: 0.95,
    chimneyPlumeOpacity: 0.96,
    birdOpacity: 0.25 - t * 0.15,
    hillVisibility: 0.68 - t * 0.18,
  };
}

export function SmogLungsVisual({ aqi, pm25, grap, cityLabel }: SmogLungsVisualProps) {
  const rawId = useId();
  const safeId = rawId.replace(/:/g, '');
  const clipId = `lungs-clip-${safeId}`;
  const skyGradId = `sky-grad-${safeId}`;

  const metrics = getSmogMetrics(aqi);
  const isSevere = aqi > 200;

  // Anatomical left & right lung lobe silhouettes (poster viewBox 0 0 520 420)
  const leftLungPath =
    'M 232 96 C 216 96, 198 106, 176 126 C 142 158, 108 214, 94 274 C 84 316, 86 350, 104 366 C 122 380, 152 374, 186 364 C 212 356, 228 352, 238 338 C 244 328, 244 294, 242 246 C 240 198, 242 138, 240 108 C 239 100, 236 96, 232 96 Z';
  const rightLungPath =
    'M 288 96 C 304 96, 322 106, 344 126 C 378 158, 412 214, 426 274 C 436 316, 434 350, 416 366 C 398 380, 368 374, 334 364 C 308 356, 292 352, 282 338 C 276 328, 276 294, 278 246 C 280 198, 278 138, 280 108 C 281 100, 284 96, 288 96 Z';

  return (
    <div className="relative overflow-hidden border border-[#E4E4E7] bg-[#B8B5AA]">
      {/* Subtle poster header strip */}
      <div className="flex items-center justify-between border-b border-[#1F1F1F]/15 bg-[#B8B5AA]/90 px-4 py-2.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#1F1F1F]">
        <span>Respiratory Burden Index</span>
        <span>Smog Fill: {metrics.coveragePercent}%</span>
      </div>

      <div className="relative flex flex-col items-center justify-center px-3 pt-2 pb-4">
        <svg
          viewBox="0 0 520 420"
          role="img"
          aria-label={`Human lungs illustration showing ${metrics.coveragePercent}% smog coverage at AQI ${aqi}`}
          className="h-auto w-full max-w-[460px] select-none"
        >
          <defs>
            <clipPath id={clipId}>
              <path d={leftLungPath} />
              <path d={rightLungPath} />
            </clipPath>

            <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={aqi > 300 ? '#787A7C' : '#C9C7BE'} />
              <stop offset="58%" stopColor={aqi > 200 ? '#A4A5A2' : '#DDDAD0'} />
              <stop offset="100%" stopColor="#D6D3C9" />
            </linearGradient>
          </defs>

          {/* Outer warm-gray poster canvas */}
          <rect x="0" y="0" width="520" height="420" fill="#B8B5AA" />

          {/* Subtle trachea & main bronchi silhouette connecting the lungs */}
          <g fill="#1F1F1F" opacity="0.9">
            <rect x="251" y="24" width="18" height="92" rx="6" />
            {/* Tracheal rings */}
            <rect x="249" y="34" width="22" height="3.5" rx="1.5" fill="#B8B5AA" opacity="0.55" />
            <rect x="249" y="45" width="22" height="3.5" rx="1.5" fill="#B8B5AA" opacity="0.55" />
            <rect x="249" y="56" width="22" height="3.5" rx="1.5" fill="#B8B5AA" opacity="0.55" />
            <rect x="249" y="67" width="22" height="3.5" rx="1.5" fill="#B8B5AA" opacity="0.55" />
            <rect x="249" y="78" width="22" height="3.5" rx="1.5" fill="#B8B5AA" opacity="0.55" />
            {/* Bronchi branches */}
            <path d="M 255 108 L 222 140 L 230 148 L 260 118 Z" />
            <path d="M 265 108 L 298 140 L 290 148 L 260 118 Z" />
          </g>

          {/* Clipped lung interior landscape */}
          <g clipPath={`url(#${clipId})`}>
            {/* 1. Sky backdrop */}
            <rect x="60" y="80" width="400" height="320" fill={`url(#${skyGradId})`} />

            {/* 2. Distant horizon haze */}
            <rect
              x="60"
              y="260"
              width="400"
              height="65"
              fill="#9EA1A3"
              opacity={aqi > 200 ? 0.55 : 0.2}
            />

            {/* 3. Flying birds across the upper horizon */}
            <g
              stroke="#1F1F1F"
              strokeWidth="2.1"
              fill="none"
              strokeLinecap="round"
              style={{
                opacity: metrics.birdOpacity,
                transition: 'opacity 700ms ease',
              }}
            >
              <path d="M 148 164 Q 154 157 160 163 Q 166 157 172 164" />
              <path d="M 176 149 Q 181 144 186 149 Q 191 144 196 149" />
              <path d="M 192 173 Q 196 168 200 173 Q 204 168 208 173" />
              <path d="M 326 154 Q 332 148 338 154 Q 344 148 350 154" />
              <path d="M 355 168 Q 360 163 365 168 Q 370 163 375 168" />
              <path d="M 312 182 Q 316 178 320 182 Q 324 178 328 182" />
            </g>

            {/* 4. Olive-green rolling hills at the base of the lungs */}
            <g
              style={{
                opacity: metrics.hillVisibility,
                transition: 'opacity 800ms ease',
              }}
            >
              {/* Back olive hill */}
              <path
                d="M 70 318 Q 140 278 215 308 T 355 296 T 450 316 L 450 395 L 70 395 Z"
                fill="#7D9455"
              />
              {/* Main olive hill */}
              <path
                d="M 70 332 Q 130 296 205 322 Q 260 340 320 315 Q 385 288 450 330 L 450 395 L 70 395 Z"
                fill="#6C8446"
              />
              {/* Foreground dark olive ridge */}
              <path
                d="M 70 356 Q 155 332 238 354 Q 330 374 450 344 L 450 395 L 70 395 Z"
                fill="#566B36"
              />

              {/* Subtle hillside tree silhouettes */}
              <g fill="#1F1F1F" opacity="0.82">
                <circle cx="118" cy="336" r="9" />
                <circle cx="128" cy="339" r="7" />
                <circle cx="152" cy="332" r="8" />
                <circle cx="388" cy="336" r="10" />
                <circle cx="376" cy="340" r="7" />
                <circle cx="404" cy="342" r="7" />
              </g>
            </g>

            {/* 5. Charcoal factory blocks & smokestacks inside the lower lung valleys */}
            <g fill="#1F1F1F">
              {/* Left lung industrial silhouettes */}
              <rect x="148" y="302" width="38" height="32" />
              <polygon points="148,302 158,292 168,302 178,292 186,302" />
              {/* Left smokestacks */}
              <polygon points="164,302 167,254 174,254 177,302" />
              <polygon points="188,314 191,264 198,264 201,314" />
              <rect x="184" y="310" width="26" height="28" />

              {/* Right lung industrial silhouettes */}
              <rect x="308" y="306" width="44" height="30" />
              <polygon points="308,306 320,295 332,306 342,295 352,306" />
              {/* Right smokestacks */}
              <polygon points="315,306 318,250 326,250 329,306" />
              <polygon points="338,306 341,266 348,266 351,306" />
              <rect x="288" y="320" width="22" height="24" />
            </g>

            {/* 6. Rising chimney smoke plumes connecting stacks to smog bank */}
            <g
              className="animate-plume-rise"
              style={{
                opacity: metrics.chimneyPlumeOpacity,
                transition: 'opacity 700ms ease',
              }}
            >
              <path
                d="M 168 254 C 156 232, 166 208, 152 188 C 142 174, 158 152, 174 166 C 188 180, 178 228, 174 254 Z"
                fill="#6E7072"
              />
              <path
                d="M 193 264 C 186 242, 200 220, 192 198 C 186 182, 204 172, 212 190 C 218 212, 204 242, 198 264 Z"
                fill="#9EA1A3"
              />
              <path
                d="M 320 250 C 312 226, 330 200, 318 176 C 310 160, 332 148, 342 168 C 350 192, 332 226, 326 250 Z"
                fill="#6E7072"
              />
              <path
                d="M 343 266 C 340 246, 356 228, 348 206 C 342 192, 360 184, 368 202 C 374 222, 356 246, 348 266 Z"
                fill="#9EA1A3"
              />
            </g>

            {/* 7. Layered dynamic gray smog cloud banks (shift vertically & fade by AQI) */}
            <g
              style={{
                transform: `translateY(${metrics.cloudTranslateY}px)`,
                transition: 'transform 900ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* Light upper smog veil */}
              <g
                className="animate-smog-slow"
                style={{ opacity: metrics.lightCloudOpacity, transition: 'opacity 700ms ease' }}
                fill="#D8DADC"
              >
                <circle cx="118" cy="115" r="46" />
                <circle cx="170" cy="108" r="52" />
                <circle cx="222" cy="118" r="42" />
                <circle cx="298" cy="116" r="44" />
                <circle cx="348" cy="106" r="52" />
                <circle cx="402" cy="118" r="46" />
                <rect x="75" y="60" width="370" height="72" />
              </g>

              {/* Mid-density slate smog layer */}
              <g
                className="animate-smog-reverse"
                style={{ opacity: metrics.midCloudOpacity, transition: 'opacity 700ms ease' }}
                fill="#9EA1A3"
              >
                <circle cx="110" cy="162" r="44" />
                <circle cx="164" cy="154" r="50" />
                <circle cx="218" cy="166" r="42" />
                <circle cx="302" cy="164" r="44" />
                <circle cx="356" cy="152" r="52" />
                <circle cx="410" cy="164" r="45" />
                <rect x="75" y="102" width="370" height="74" />
              </g>

              {/* Heavy dark-gray particulate mass */}
              <g
                className="animate-smog-slow"
                style={{ opacity: metrics.darkCloudOpacity, transition: 'opacity 700ms ease' }}
                fill="#6E7072"
              >
                <circle cx="116" cy="212" r="46" />
                <circle cx="174" cy="204" r="54" />
                <circle cx="228" cy="216" r="42" />
                <circle cx="292" cy="214" r="44" />
                <circle cx="348" cy="202" r="54" />
                <circle cx="404" cy="214" r="46" />
                <rect x="75" y="140" width="370" height="86" />
              </g>

              {/* Severe Stage III/IV smothering lower bank */}
              {aqi > 250 && (
                <g
                  style={{
                    opacity: Math.min(0.92, (aqi - 250) / 220),
                    transition: 'opacity 800ms ease',
                  }}
                  fill="#525558"
                >
                  <circle cx="122" cy="264" r="46" />
                  <circle cx="182" cy="256" r="52" />
                  <circle cx="228" cy="268" r="38" />
                  <circle cx="292" cy="266" r="40" />
                  <circle cx="344" cy="254" r="52" />
                  <circle cx="400" cy="264" r="46" />
                </g>
              )}
            </g>
          </g>

          {/* Crisp charcoal lung outline framing the clipped illustration */}
          <path
            d={leftLungPath}
            fill="none"
            stroke="#1F1F1F"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d={rightLungPath}
            fill="none"
            stroke="#1F1F1F"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        </svg>

        {/* Bold Editorial Overlay Readout beneath the lungs */}
        <div className="mt-1 flex w-full flex-wrap items-end justify-between gap-3 border-t border-[#1F1F1F]/15 px-3 pt-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1F1F1F]/75">
              {cityLabel ?? 'Live Station'} · Indian AQI
            </p>
            <div className="flex items-baseline gap-2.5">
              <span
                className={`font-mono text-5xl font-bold tracking-tight tabular-nums ${
                  isSevere ? 'text-[#DC2626]' : 'text-[#111111]'
                }`}
              >
                {aqi}
              </span>
              <span className="font-mono text-xs text-[#1F1F1F]/80">
                PM2.5: {pm25} µg/m³
              </span>
            </div>
          </div>

          {grap && (
            <div className="text-right">
              <span
                className={`inline-block border px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-wider ${
                  grap.isCritical
                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                    : grap.isSevere
                    ? 'border-[#DC2626] bg-white/90 text-[#DC2626]'
                    : 'border-[#1F1F1F] bg-white/85 text-[#111111]'
                }`}
              >
                {grap.stageLabel}
              </span>
              <p className="mt-1 font-mono text-[11px] text-[#1F1F1F]/80">
                Category: {grap.category}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
