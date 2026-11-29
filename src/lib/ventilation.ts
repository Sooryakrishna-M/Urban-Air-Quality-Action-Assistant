export type VentilationStatus = 'Safe' | 'Caution' | 'Keep Sealed';

export interface VentilationWindow {
  startTime: string;
  endTime: string;
  avgPm25: number;
  status: VentilationStatus;
  rationale: string;
}

function formatHour12(hour24: number): string {
  const normalized = ((hour24 % 24) + 24) % 24;
  const suffix = normalized >= 12 ? 'PM' : 'AM';
  const hour12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${hour12}:00 ${suffix}`;
}

function parseHourFromIso(isoLocal: string): number | null {
  const match = /T(\d{2}):\d{2}/.exec(isoLocal);
  if (!match) return null;
  const hour = Number(match[1]);
  return Number.isInteger(hour) ? hour : null;
}

/**
 * Scans the 24-hour hourly PM2.5 forecast to find the lowest 2-hour consecutive
 * window between 10:00 AM and 5:00 PM (slots 10:00 through 16:00 covering 10:00–17:00).
 */
export function findSafeVentilationWindow(
  hourlyTimes: string[],
  hourlyPm25: Array<number | null | undefined>
): VentilationWindow {
  const daytimeSlots: Array<{ hour: number; pm25: number }> = [];

  for (let i = 0; i < Math.min(hourlyTimes.length, hourlyPm25.length); i++) {
    const hour = parseHourFromIso(hourlyTimes[i]);
    const pm25 = hourlyPm25[i];
    if (hour !== null && hour >= 10 && hour <= 16 && typeof pm25 === 'number' && Number.isFinite(pm25)) {
      daytimeSlots.push({ hour, pm25 });
    }
  }

  let bestStartHour = 13;
  let bestAvg = Number.POSITIVE_INFINITY;

  for (let i = 0; i < daytimeSlots.length - 1; i++) {
    const current = daytimeSlots[i];
    const next = daytimeSlots[i + 1];
    if (next.hour === current.hour + 1) {
      const avg = (current.pm25 + next.pm25) / 2;
      if (avg < bestAvg) {
        bestAvg = avg;
        bestStartHour = current.hour;
      }
    }
  }

  if (!Number.isFinite(bestAvg)) {
    const valid = hourlyPm25.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const fallbackAvg = valid.length > 0 ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;
    bestAvg = fallbackAvg;
    bestStartHour = 14;
  }

  const roundedAvg = Math.round(bestAvg * 10) / 10;
  let status: VentilationStatus;
  let rationale: string;

  if (roundedAvg <= 60) {
    status = 'Safe';
    rationale = `Lowest daytime PM2.5 averages ${roundedAvg} µg/m³ (within India's 60 µg/m³ 24h NAAQS limit). Open opposite windows briefly for fresh cross-ventilation.`;
  } else if (roundedAvg <= 120) {
    status = 'Caution';
    rationale = `Lowest daytime PM2.5 is elevated at ${roundedAvg} µg/m³. Limit window opening to 15–20 minutes while running kitchen/bath exhaust or indoor filtration.`;
  } else {
    status = 'Keep Sealed';
    rationale = `Even the cleanest afternoon window reaches ${roundedAvg} µg/m³ PM2.5. Keep exterior doors and windows sealed with damp-cloth draft blockers.`;
  }

  return {
    startTime: formatHour12(bestStartHour),
    endTime: formatHour12(bestStartHour + 2),
    avgPm25: roundedAvg,
    status,
    rationale,
  };
}
