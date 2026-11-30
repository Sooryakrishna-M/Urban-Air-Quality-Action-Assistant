import type { HouseholdProfile } from './types';

export interface JudgePreset {
  id: string;
  label: string;
  sublabel: string;
  city: string;
  profile: HouseholdProfile;
}

export const JUDGE_PRESETS: JudgePreset[] = [
  {
    id: 'noida-family',
    label: 'Noida — Family with Young Kids',
    sublabel: 'No Purifier · Budget Mode · Car/Cab',
    city: 'Noida',
    profile: {
      label: 'Noida — Family with Young Kids (No Purifier)',
      householdType: 'family_kids',
      hasPurifier: false,
      budgetMode: true,
      hasRespiratoryRisk: true,
      commuteMode: 'car_or_cab',
    },
  },
  {
    id: 'mumbai-commuter',
    label: 'Mumbai — Daily Office Commuter',
    sublabel: 'Has Purifier · Standard · Car/Cab',
    city: 'Mumbai',
    profile: {
      label: 'Mumbai — Daily Office Commuter (Has Purifier)',
      householdType: 'office_commuter',
      hasPurifier: true,
      budgetMode: false,
      hasRespiratoryRisk: false,
      commuteMode: 'car_or_cab',
    },
  },
  {
    id: 'kolkata-senior',
    label: 'Kolkata — Senior Citizen with Asthma',
    sublabel: 'Budget Mode · Respiratory Risk · Metro/Bus',
    city: 'Kolkata',
    profile: {
      label: 'Kolkata — Senior Citizen with Asthma (Budget Mode)',
      householdType: 'senior_asthma',
      hasPurifier: false,
      budgetMode: true,
      hasRespiratoryRisk: true,
      commuteMode: 'metro_bus',
    },
  },
];

export function formatReadingTime(isoLocal: string): string {
  if (!isoLocal) return '—';
  const [datePart, timePart] = isoLocal.split('T');
  if (!timePart) return isoLocal;
  const [hourStr, minuteStr] = timePart.split(':');
  const h = Number(hourStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${datePart} · ${h12}:${minuteStr} ${suffix} IST`;
}
