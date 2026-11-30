import type { HouseholdProfile, PlanApiRequest } from './types';

const VALID_HOUSEHOLD_TYPES = new Set<HouseholdProfile['householdType']>([
  'family_kids',
  'office_commuter',
  'senior_asthma',
  'general',
]);

const VALID_COMMUTE_MODES = new Set<HouseholdProfile['commuteMode']>([
  'car_or_cab',
  'two_wheeler',
  'metro_bus',
  'wfh',
]);

function sanitizeLabel(value: unknown, maxLen = 80): string {
  if (typeof value !== 'string') return '';
  // Strip control characters/newlines to prevent prompt injection
  return value.replace(/[\r\n\t\x00-\x1f\x7f]/g, ' ').trim().slice(0, maxLen);
}

function isFiniteNonNegative(val: unknown, max = 5000): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= max;
}

export type PlanValidationResult =
  | { ok: true; data: PlanApiRequest }
  | { ok: false; error: string };

/**
 * Validates and sanitizes incoming /api/plan payloads before building the LLM prompt.
 */
export function validatePlanRequest(raw: unknown): PlanValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const body = raw as Partial<PlanApiRequest>;
  const aq = body.airQuality;
  const profile = body.profile;

  if (!aq || !aq.location || !aq.current || !aq.grap || !aq.ventilationWindow || !profile) {
    return { ok: false, error: 'Both live airQuality data and household profile are required.' };
  }

  const cityName = sanitizeLabel(aq.location.name, 80);
  const stateName = sanitizeLabel(aq.location.state, 80) || 'India';
  if (!cityName) {
    return { ok: false, error: 'Valid airQuality.location.name is required.' };
  }

  if (
    !isFiniteNonNegative(aq.current.aqi, 2000) ||
    !isFiniteNonNegative(aq.current.usAqi, 2000) ||
    !isFiniteNonNegative(aq.current.pm25, 3000) ||
    !isFiniteNonNegative(aq.current.pm10, 5000) ||
    !isFiniteNonNegative(aq.ventilationWindow.avgPm25, 3000)
  ) {
    return { ok: false, error: 'Air quality telemetry contains invalid numeric readings.' };
  }

  if (!VALID_HOUSEHOLD_TYPES.has(profile.householdType)) {
    return { ok: false, error: 'Invalid householdType in household profile.' };
  }

  if (!VALID_COMMUTE_MODES.has(profile.commuteMode)) {
    return { ok: false, error: 'Invalid commuteMode in household profile.' };
  }

  if (
    typeof profile.hasPurifier !== 'boolean' ||
    typeof profile.budgetMode !== 'boolean' ||
    typeof profile.hasRespiratoryRisk !== 'boolean'
  ) {
    return { ok: false, error: 'Household profile boolean flags must be true or false.' };
  }

  const sanitized: PlanApiRequest = {
    airQuality: {
      ...aq,
      location: {
        ...aq.location,
        name: cityName,
        state: stateName,
      },
      current: {
        ...aq.current,
        readingTime: sanitizeLabel(aq.current.readingTime, 40) || 'Current IST',
      },
      grap: {
        ...aq.grap,
        stageLabel: sanitizeLabel(aq.grap.stageLabel, 60) || 'Unknown',
        category: sanitizeLabel(aq.grap.category, 40) || 'Unknown',
        officialMeasures: Array.isArray(aq.grap.officialMeasures)
          ? aq.grap.officialMeasures.slice(0, 6).map((m) => sanitizeLabel(m, 140)).filter(Boolean)
          : [],
      },
      ventilationWindow: {
        ...aq.ventilationWindow,
        startTime: sanitizeLabel(aq.ventilationWindow.startTime, 20) || '12:00 PM',
        endTime: sanitizeLabel(aq.ventilationWindow.endTime, 20) || '2:00 PM',
        status:
          aq.ventilationWindow.status === 'Safe' ||
          aq.ventilationWindow.status === 'Caution' ||
          aq.ventilationWindow.status === 'Keep Sealed'
            ? aq.ventilationWindow.status
            : 'Caution',
      },
    },
    profile: {
      householdType: profile.householdType,
      hasPurifier: profile.hasPurifier,
      budgetMode: profile.budgetMode,
      hasRespiratoryRisk: profile.hasRespiratoryRisk,
      commuteMode: profile.commuteMode,
    },
  };

  return { ok: true, data: sanitized };
}
