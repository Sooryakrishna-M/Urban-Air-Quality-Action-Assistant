# VayuGuard — GRAP-Aware Urban Air Quality Survival Planner

**Turn raw AQI numbers into an hour-by-hour household survival plan.**

Most air quality apps stop at showing a raw AQI number. **VayuGuard** fetches live particulate data for any Indian city, converts it deterministically to India's **CPCB National Air Quality Index** and **GRAP (Graded Response Action Plan) Stages I–IV**, scans the 24-hour forecast for the exact 2-hour daytime **Safe Ventilation Window**, and uses **Gemini (`@google/genai`)** with structured JSON output to generate a personalized Morning/Afternoon/Evening survival protocol tailored to your household, budget, purifier access, and respiratory risk.

---

## Key Features

- **Live Indian City Telemetry (Zero Fake AQI):** Fetches real-time `pm2_5`, `pm10`, and `us_aqi` plus 24-hour hourly forecasts in `Asia/Kolkata` directly from the free **Open-Meteo Geocoding & Air Quality APIs** with visible source and timestamp attribution.
- **Deterministic CPCB AQI & GRAP Mapper:** Computes Indian CPCB-equivalent AQI from live PM2.5/PM10 breakpoints and maps it deterministically to `Normal / Satisfactory`, `Moderate (Pre-GRAP Watch)`, and **GRAP Stages I–IV** along with active civic measures.
- **Safe Ventilation Window Calculator:** Scans hourly PM2.5 forecasts between **10:00 AM and 5:00 PM** to pinpoint the cleanest consecutive 2-hour window and classifies it as `Safe`, `Caution`, or `Keep Sealed`.
- **Dynamic "Smog Lungs" SVG Illustration:** Custom responsive SVG (`<SmogLungsVisual />`) featuring warm-gray backdrop (`#B8B5AA`), olive-green hills (`#6C8446`), charcoal smokestacks (`#1F1F1F`), flying birds, and animated gray smog clouds clipped inside anatomical lung silhouettes whose height and opacity shift dynamically with live AQI.
- **One-Click Household Scenarios (Judge Presets):**
  - *Noida — Family with Young Kids (No Purifier, Budget Mode)*
  - *Mumbai — Daily Office Commuter (Has Purifier)*
  - *Kolkata — Senior Citizen with Asthma (Budget Mode)*
- **Structured Gemini Survival Plan:** Generates a household-specific headline directive, Morning/Afternoon/Evening action blocks (with `healthImpact` and `emissionImpact`), 3 budget-aware Indoor Air Quality (IAQ) hacks, and a daily commute CO₂ swap.
- **Editorial Dark-Gray UI:** High-contrast `#0d0d0e` / `#161618` dark-gray theme using `Space Grotesk` + `Inter` + `JetBrains Mono`, with surgical red (`#DC2626` / `#EF4444`) reserved strictly for severe AQI (`> 200`), GRAP Stage III/IV, and `Keep Sealed` warnings.

---

## How It Is Built

### Tech Stack
- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling & Typography:** Tailwind CSS v4, `Space Grotesk`, `Inter`, and `JetBrains Mono` via `next/font/google`, `lucide-react` icons
- **Live Data:** Open-Meteo Geocoding API & Open-Meteo Air Quality API
- **GenAI Reasoning:** `@google/genai` SDK using strict `responseMimeType: "application/json"` + `responseSchema` (prioritizing `gemini-3.5-flash-lite` with automatic fallback across `gemini-3.6-flash`, `gemini-3.5-flash`, and `gemini-2.5-flash`)

### Architecture Overview

```
Browser (src/app/page.tsx)
  │
  ├── GET /api/air-quality?city=...
  │     ├── Open-Meteo Geocoding (cached static coordinates)
  │     ├── Open-Meteo Air Quality (live current + 24h hourly PM2.5/PM10/US-AQI)
  │     ├── src/lib/grap.ts        -> CPCB AQI + GRAP Stage I–IV mapping
  │     └── src/lib/ventilation.ts -> Lowest 2h PM2.5 window (10 AM – 5 PM)
  │
  └── POST /api/plan
        └── src/app/api/plan/route.ts
              ├── Reads server-only process.env.GEMINI_API_KEY
              ├── Grounds prompt strictly in live Open-Meteo telemetry
              └── Returns schema-validated SurvivalPlan JSON
```

### Project Structure

```text
├── .env.example                       # Environment template (GEMINI_API_KEY)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── air-quality/route.ts   # Live Open-Meteo + GRAP + ventilation API
│   │   │   └── plan/route.ts          # Server-side Gemini structured JSON API
│   │   ├── globals.css                # Dark-gray theme tokens & SVG smog keyframes
│   │   ├── layout.tsx                 # Font loading (Space Grotesk, Inter, JetBrains Mono)
│   │   └── page.tsx                   # Main dashboard, presets, controls & survival plan
│   ├── components/
│   │   └── SmogLungsVisual.tsx        # AQI-driven animated SVG lung illustration
│   └── lib/
│       ├── airQuality.ts              # Open-Meteo client, coordinate & 60s AQI cache
│       ├── grap.ts                    # Deterministic CPCB breakpoints & GRAP stages
│       ├── types.ts                   # Shared TypeScript interfaces
│       └── ventilation.ts             # Deterministic 2-hour daytime ventilation scanner
```

---

## Security & Data Integrity

1. **Zero AQI Hallucination:** Gemini never generates or modifies AQI, PM2.5, or PM10 readings. All metrics come from Open-Meteo and deterministic functions in `src/lib/grap.ts` and `src/lib/ventilation.ts`.
2. **Server-Only API Key:** `GEMINI_API_KEY` has no `NEXT_PUBLIC_` prefix and is accessed exclusively inside `src/app/api/plan/route.ts`. `.env.local` is gitignored via `.gitignore`.
3. **Structured Output Enforcement:** `POST /api/plan` enforces a strict `@google/genai` `responseSchema` and validates the returned payload structure before sending it to the client.

---

## Local Development

### 1. Install dependencies
```bash
npm install
```

### 2. Configure your Gemini API key
Copy `.env.example` to `.env.local` and add your Google AI Studio key:
```env
GEMINI_API_KEY=your_actual_gemini_api_key
```

### 3. Run the app
Development mode:
```bash
npm run dev
```

Production mode (recommended for fastest performance):
```bash
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000).

---

## Deploying on Vercel

Because VayuGuard uses Next.js server-side API routes (`/api/air-quality` and `/api/plan`), deploy on **Vercel** (not GitHub Pages):

1. Push your repository to GitHub (`git push origin main`).
2. Go to [vercel.com/new](https://vercel.com/new) and import **`Urban-Air-Quality-Action-Assistant`**.
3. Keep the Framework Preset as **Next.js** and Root Directory as `./`.
4. Under **Environment Variables**, add:
   - **Name:** `GEMINI_API_KEY`
   - **Value:** your Gemini API key
5. Click **Deploy**.
