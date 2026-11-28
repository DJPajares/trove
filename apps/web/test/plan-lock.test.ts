import { expect, test } from 'vitest';

import { type AccountPlanSnapshot, isAtTripLimit, isPlusLocked } from '@/lib/plan/api';

const plan = (overrides: Partial<AccountPlanSnapshot> = {}): AccountPlanSnapshot => ({
  aiPlanner: {
    allowance: 3,
    availableCredits: 3,
    maxItineraryDays: 10,
    maxRealPlaceItems: 12,
    nextRenewalAt: null,
    periodEnd: null,
    periodStart: '2026-11-28T00:00:00.000Z',
    renewalPolicy: 'lifetime',
    reservedCredits: 0,
    tier: 'free',
    usedCredits: 0,
  },
  limitsEnabled: true,
  plan: 'free',
  premium: false,
  trips: { active: 2, maxActive: 2 },
  ...overrides,
});

test('an unknown plan never locks a feature or refuses a trip', () => {
  expect(isPlusLocked(undefined)).toBe(false);
  expect(isPlusLocked(null)).toBe(false);
  expect(isAtTripLimit(undefined)).toBe(false);
});

test('Free locks Plus features and is at its limit with two active trips', () => {
  expect(isPlusLocked(plan())).toBe(true);
  expect(isAtTripLimit(plan())).toBe(true);
  expect(isAtTripLimit(plan({ trips: { active: 1, maxActive: 2 } }))).toBe(false);
});

test('Plus, or plan limits switched off, locks nothing', () => {
  expect(isPlusLocked(plan({ plan: 'plus', premium: true }))).toBe(false);
  expect(
    isPlusLocked(
      plan({ limitsEnabled: false, premium: true, trips: { active: 5, maxActive: null } }),
    ),
  ).toBe(false);
  expect(isAtTripLimit(plan({ trips: { active: 9, maxActive: null } }))).toBe(false);
});
