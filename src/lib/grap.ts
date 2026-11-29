export type GrapStageCode =
  | 'NORMAL'
  | 'MODERATE'
  | 'STAGE_I'
  | 'STAGE_II'
  | 'STAGE_III'
  | 'STAGE_IV';

export interface GrapInfo {
  aqi: number;
  stageCode: GrapStageCode;
  stageLabel: string;
  category: string;
  /** True when AQI > 200 (Poor / GRAP Stage I+) */
  isSevere: boolean;
  /** True when GRAP Stage III or IV (Severe / Severe+, AQI > 400) */
  isCritical: boolean;
  summary: string;
  officialMeasures: string[];
}

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

// India CPCB National Air Quality Index (NAQI) breakpoints
const CPCB_PM25_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 30, iLow: 0, iHigh: 50 },
  { cLow: 30, cHigh: 60, iLow: 51, iHigh: 100 },
  { cLow: 60, cHigh: 90, iLow: 101, iHigh: 200 },
  { cLow: 90, cHigh: 120, iLow: 201, iHigh: 300 },
  { cLow: 120, cHigh: 250, iLow: 301, iHigh: 400 },
  { cLow: 250, cHigh: 380, iLow: 401, iHigh: 500 },
];

const CPCB_PM10_BREAKPOINTS: Breakpoint[] = [
  { cLow: 0, cHigh: 50, iLow: 0, iHigh: 50 },
  { cLow: 50, cHigh: 100, iLow: 51, iHigh: 100 },
  { cLow: 100, cHigh: 250, iLow: 101, iHigh: 200 },
  { cLow: 250, cHigh: 350, iLow: 201, iHigh: 300 },
  { cLow: 350, cHigh: 430, iLow: 301, iHigh: 400 },
  { cLow: 430, cHigh: 510, iLow: 401, iHigh: 500 },
];

function computeSubIndex(concentration: number, breakpoints: Breakpoint[]): number {
  if (!Number.isFinite(concentration) || concentration <= 0) {
    return 0;
  }

  for (const bp of breakpoints) {
    if (concentration <= bp.cHigh) {
      const ratio = (concentration - bp.cLow) / (bp.cHigh - bp.cLow);
      return Math.round(bp.iLow + ratio * (bp.iHigh - bp.iLow));
    }
  }

  // Extrapolate smoothly above 500 using the top bracket slope
  const last = breakpoints[breakpoints.length - 1];
  const slope = (last.iHigh - last.iLow) / (last.cHigh - last.cLow);
  return Math.round(last.iHigh + (concentration - last.cHigh) * slope);
}

/**
 * Computes the deterministic Indian CPCB-equivalent AQI from live PM2.5 and PM10 concentrations.
 */
export function computeCpcbAqi(pm25: number, pm10: number, fallbackUsAqi = 0): number {
  const validPm25 = Number.isFinite(pm25) && pm25 >= 0;
  const validPm10 = Number.isFinite(pm10) && pm10 >= 0;

  if (!validPm25 && !validPm10) {
    return Math.max(0, Math.round(fallbackUsAqi));
  }

  const pm25Index = validPm25 ? computeSubIndex(pm25, CPCB_PM25_BREAKPOINTS) : 0;
  const pm10Index = validPm10 ? computeSubIndex(pm10, CPCB_PM10_BREAKPOINTS) : 0;
  return Math.max(pm25Index, pm10Index);
}

/**
 * Maps live AQI to India's Graded Response Action Plan (GRAP) stages.
 */
export function mapAqiToGrap(rawAqi: number): GrapInfo {
  const aqi = Math.max(0, Math.round(rawAqi));

  if (aqi <= 100) {
    return {
      aqi,
      stageCode: 'NORMAL',
      stageLabel: 'Normal / Satisfactory',
      category: aqi <= 50 ? 'Good' : 'Satisfactory',
      isSevere: false,
      isCritical: false,
      summary: 'Air quality is within acceptable limits. Standard ventilation and outdoor activity are safe.',
      officialMeasures: [
        'Routine dust suppression and clean-fuel enforcement',
        'No emergency GRAP restrictions active',
      ],
    };
  }

  if (aqi <= 200) {
    return {
      aqi,
      stageCode: 'MODERATE',
      stageLabel: 'Moderate (Pre-GRAP Watch)',
      category: 'Moderate',
      isSevere: false,
      isCritical: false,
      summary: 'Sensitive groups may feel mild discomfort. Limit prolonged exertion near busy arterial roads.',
      officialMeasures: [
        'Strict ban on open waste and biomass burning',
        'Dust control checks at active construction sites',
      ],
    };
  }

  if (aqi <= 300) {
    return {
      aqi,
      stageCode: 'STAGE_I',
      stageLabel: 'GRAP Stage I',
      category: 'Poor',
      isSevere: true,
      isCritical: false,
      summary: 'GRAP Stage I active. Outdoor exposure carries respiratory risk; shift exercise indoors.',
      officialMeasures: [
        'Mechanized road sweeping and water sprinkling on hotspots',
        'Strict enforcement of anti-smog guns at construction sites',
        'Zero tolerance for open garbage burning and DG set misuse',
      ],
    };
  }

  if (aqi <= 400) {
    return {
      aqi,
      stageCode: 'STAGE_II',
      stageLabel: 'GRAP Stage II',
      category: 'Very Poor',
      isSevere: true,
      isCritical: false,
      summary: 'GRAP Stage II active. Prolonged exposure causes respiratory illness; keep homes sealed outside low-PM windows.',
      officialMeasures: [
        'Ban on coal and firewood in tandoors, hotels, and eateries',
        'Regulated diesel generator usage; enhanced metro/bus frequency',
        'Daily water sprinkling with dust suppressants on major roads',
      ],
    };
  }

  if (aqi <= 450) {
    return {
      aqi,
      stageCode: 'STAGE_III',
      stageLabel: 'GRAP Stage III',
      category: 'Severe',
      isSevere: true,
      isCritical: true,
      summary: 'GRAP Stage III Severe Alert. High health risk even for healthy adults; avoid all outdoor exertion.',
      officialMeasures: [
        'Strict ban on non-essential construction and demolition work',
        'BS-III petrol and BS-IV diesel four-wheeler restrictions',
        'Primary schools encouraged to shift to hybrid or online mode',
      ],
    };
  }

  return {
    aqi,
    stageCode: 'STAGE_IV',
    stageLabel: 'GRAP Stage IV',
    category: 'Severe+',
    isSevere: true,
    isCritical: true,
    summary: 'GRAP Stage IV Emergency. Hazardous particulate levels; maintain sealed indoor micro-environments and N95 protection.',
    officialMeasures: [
      'Entry ban on non-essential diesel trucks and commercial vehicles',
      '50% work-from-home advisory for offices and school closures',
      'Complete halt on linear public infrastructure construction projects',
    ],
  };
}
