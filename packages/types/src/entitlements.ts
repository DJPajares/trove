/** API-owned values. Clients display these; they never decide allowances. */
export type PlanKey = 'free' | 'plus';
export type CreditRenewalPolicy = 'lifetime' | 'monthly';

export type AiPlannerEntitlementSnapshot = {
  tier: PlanKey;
  allowance: number;
  usedCredits: number;
  reservedCredits: number;
  availableCredits: number;
  renewalPolicy: CreditRenewalPolicy;
  periodStart: string;
  periodEnd: string | null;
  nextRenewalAt: string | null;
  maxItineraryDays: number;
  maxRealPlaceItems: number;
};

/**
 * The account's plan as it applies right now (PRD 42). `premium` and
 * `trips.maxActive` already account for `limitsEnabled`: while plan limits are
 * switched off, every account is premium with no active-trip limit.
 */
export type AccountPlanSnapshot = {
  plan: PlanKey;
  limitsEnabled: boolean;
  premium: boolean;
  aiPlanner: AiPlannerEntitlementSnapshot;
  trips: { active: number; maxActive: number | null };
};
