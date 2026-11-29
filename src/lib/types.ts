import type { LiveAirQualityPayload } from './airQuality';

export type HouseholdType =
  | 'family_kids'
  | 'office_commuter'
  | 'senior_asthma'
  | 'general';

export interface HouseholdProfile {
  label?: string;
  householdType: HouseholdType;
  hasPurifier: boolean;
  budgetMode: boolean;
  hasRespiratoryRisk: boolean;
  commuteMode: 'car_or_cab' | 'two_wheeler' | 'metro_bus' | 'wfh';
}

export interface ScheduleBlock {
  timeBlock: 'Morning' | 'Afternoon' | 'Evening';
  actionTitle: string;
  recommendation: string;
  healthImpact: string;
  emissionImpact: string;
}

export interface IndoorHack {
  title: string;
  steps: string;
  costEstimate: string;
  effectiveness: string;
}

export interface CommuteSwap {
  from: string;
  to: string;
  estimatedCo2SavedKg: number;
  explanation: string;
}

export interface SurvivalPlan {
  headlineAlert: string;
  schedule: ScheduleBlock[];
  indoorHacks: IndoorHack[];
  commuteSwap: CommuteSwap;
}

export interface PlanApiRequest {
  airQuality: LiveAirQualityPayload;
  profile: HouseholdProfile;
}

export interface PlanApiResponse {
  plan: SurvivalPlan;
  model: string;
  generatedAt: string;
}
