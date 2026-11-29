import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import type { PlanApiRequest, SurvivalPlan } from '@/lib/types';

const PLAN_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    headlineAlert: {
      type: Type.STRING,
      description: 'Short, urgent 1-sentence summary tailored to this household and live GRAP stage.',
    },
    schedule: {
      type: Type.ARRAY,
      description: 'Exactly 3 time-blocked schedule items for Morning, Afternoon, and Evening.',
      items: {
        type: Type.OBJECT,
        properties: {
          timeBlock: {
            type: Type.STRING,
            enum: ['Morning', 'Afternoon', 'Evening'],
          },
          actionTitle: {
            type: Type.STRING,
            description: 'Crisp 3-6 word action headline.',
          },
          recommendation: {
            type: Type.STRING,
            description: 'Concrete, India-specific actionable guidance using the exact safe ventilation window when relevant.',
          },
          healthImpact: {
            type: Type.STRING,
            description: 'Clear explanation of how this protects the household from PM2.5/PM10 exposure.',
          },
          emissionImpact: {
            type: Type.STRING,
            description: 'How this action helps lower household or local urban emissions.',
          },
        },
        required: ['timeBlock', 'actionTitle', 'recommendation', 'healthImpact', 'emissionImpact'],
      },
    },
    indoorHacks: {
      type: Type.ARRAY,
      description: 'Exactly 3 budget-aware indoor air quality hacks tailored to purifier availability.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          steps: { type: Type.STRING },
          costEstimate: { type: Type.STRING },
          effectiveness: { type: Type.STRING },
        },
        required: ['title', 'steps', 'costEstimate', 'effectiveness'],
      },
    },
    commuteSwap: {
      type: Type.OBJECT,
      properties: {
        from: { type: Type.STRING },
        to: { type: Type.STRING },
        estimatedCo2SavedKg: { type: Type.NUMBER },
        explanation: { type: Type.STRING },
      },
      required: ['from', 'to', 'estimatedCo2SavedKg', 'explanation'],
    },
  },
  required: ['headlineAlert', 'schedule', 'indoorHacks', 'commuteSwap'],
};

function isValidPlan(data: unknown): data is SurvivalPlan {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Partial<SurvivalPlan>;
  return (
    typeof obj.headlineAlert === 'string' &&
    Array.isArray(obj.schedule) &&
    obj.schedule.length === 3 &&
    Array.isArray(obj.indoorHacks) &&
    obj.indoorHacks.length === 3 &&
    Boolean(obj.commuteSwap && typeof obj.commuteSwap.from === 'string')
  );
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_key_here') {
    return NextResponse.json(
      {
        error:
          'Server GEMINI_API_KEY is missing. Set GEMINI_API_KEY in .env.local (see .env.example) and restart the server.',
        missingKey: true,
      },
      { status: 503 }
    );
  }

  let body: PlanApiRequest;
  try {
    body = (await request.json()) as PlanApiRequest;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!body?.airQuality?.current || !body?.airQuality?.grap || !body?.airQuality?.ventilationWindow || !body?.profile) {
    return NextResponse.json(
      { error: 'Both live airQuality data and household profile are required.' },
      { status: 400 }
    );
  }

  const { airQuality, profile } = body;
  const ai = new GoogleGenAI({ apiKey });

  const prompt = [
    'Generate a hyper-personalized daily urban air quality survival plan for an Indian household.',
    '',
    'LIVE VERIFIED DATA (DO NOT ALTER OR INVENT ANY NUMBERS):',
    `- City: ${airQuality.location.name}, ${airQuality.location.state}`,
    `- Reading Time (IST): ${airQuality.current.readingTime}`,
    `- Indian CPCB-Equivalent AQI: ${airQuality.current.aqi} (${airQuality.grap.stageLabel} — ${airQuality.grap.category})`,
    `- US AQI: ${airQuality.current.usAqi}`,
    `- PM2.5: ${airQuality.current.pm25} µg/m³ | PM10: ${airQuality.current.pm10} µg/m³`,
    `- Official GRAP Measures Active: ${airQuality.grap.officialMeasures.join('; ')}`,
    `- Deterministic Safe Ventilation Window (10 AM - 5 PM scan): ${airQuality.ventilationWindow.startTime} to ${airQuality.ventilationWindow.endTime} (avg PM2.5: ${airQuality.ventilationWindow.avgPm25} µg/m³, status: ${airQuality.ventilationWindow.status})`,
    '',
    'HOUSEHOLD PROFILE:',
    `- Household Type: ${profile.householdType}`,
    `- Has HEPA Air Purifier: ${profile.hasPurifier ? 'Yes' : 'No'}`,
    `- Budget Mode (prefer zero/low-cost hacks): ${profile.budgetMode ? 'Yes' : 'No'}`,
    `- Respiratory Vulnerability (kids, asthma, seniors): ${profile.hasRespiratoryRisk ? 'Yes' : 'No'}`,
    `- Primary Commute Mode: ${profile.commuteMode}`,
    '',
    'REQUIREMENTS:',
    '1. Reference the exact safe ventilation window in the Afternoon or Morning schedule block and respect its status (Safe / Caution / Keep Sealed).',
    '2. If hasPurifier is false or budgetMode is true, focus indoorHacks on zero/low-cost Indian-context measures (e.g., wet-mopping instead of dry sweeping, kitchen exhaust/lid-covered tadka, damp-towel door sealing, DIY Corsi-Rosenthal box with MERV-13/HEPA filter + box fan, indoor placement).',
    '3. If hasPurifier is true, include purifier CADR/room-sealing placement, filter pre-cleaning, and peak-hour boost scheduling.',
    '4. Every schedule block must explain both healthImpact and emissionImpact.',
    '5. Keep commuteSwap realistic for Indian cities (Metro/Bus/Carpool/WFH) with plausible daily CO2 savings in kg.',
  ].join('\n');

  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.5-flash',
    'gemini-2.5-flash',
  ] as const;

  try {
    let responseText: string | undefined;
    let usedModel: string = candidateModels[0];
    let lastError: unknown;

    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction:
              'You are VayuGuard, an Indian urban air quality and public health action planner. Never fabricate or change AQI, PM2.5, or PM10 metrics; only reason from the live data supplied.',
            responseMimeType: 'application/json',
            responseSchema: PLAN_SCHEMA,
            temperature: 0.3,
            httpOptions: { timeout: 12_000 },
          },
        });
        responseText = response.text;
        usedModel = modelName;
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isTransientOrDeprecated =
          msg.includes('NOT_FOUND') ||
          msg.includes('404') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('503') ||
          msg.includes('DEADLINE_EXCEEDED') ||
          msg.includes('504') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('429') ||
          msg.includes('aborted') ||
          msg.includes('timeout') ||
          msg.includes('Timeout');
        if (!isTransientOrDeprecated) {
          throw err;
        }
      }
    }

    if (!responseText) {
      throw lastError instanceof Error ? lastError : new Error('Empty response received from Gemini.');
    }

    const parsed = JSON.parse(responseText) as unknown;
    if (!isValidPlan(parsed)) {
      throw new Error('Gemini output did not match the expected survival plan schema.');
    }

    return NextResponse.json(
      {
        plan: parsed,
        model: usedModel,
        generatedAt: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate AI survival plan.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
