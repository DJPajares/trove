import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';

import { arePlanLimitsDisabled } from '../src/environment.js';
import { countActiveTrips, resolveAccountPlan } from '../src/services/account-plan.js';
import { creditModels } from './support/fake-ai-credits.js';

const ownerId = randomUUID();
// 05:00 UTC on the 28th is still the evening of the 27th in Honolulu.
const now = new Date('2026-11-28T05:00:00.000Z');

type TripRow = {
  ownerId: string;
  archivedAt: Date | null;
  startDate: Date;
  endDate: Date;
  referenceTimeZone: string;
};

function trip(startDate: string, endDate: string, overrides: Partial<TripRow> = {}): TripRow {
  return {
    ownerId,
    archivedAt: null,
    startDate: new Date(`${startDate}T00:00:00Z`),
    endDate: new Date(`${endDate}T00:00:00Z`),
    referenceTimeZone: 'UTC',
    ...overrides,
  };
}

function store(trips: TripRow[]) {
  const credits = creditModels(now);
  const tx = {
    ...credits.models,
    $queryRaw: async () => [{ id: ownerId }],
    trip: {
      // Mirrors the query's own filter, so the test fails if the filter drops a trip.
      findMany: async ({ where }: { where: { ownerId: string; endDate: { gte: Date } } }) =>
        trips.filter(
          (row) =>
            row.ownerId === where.ownerId &&
            row.archivedAt === null &&
            row.endDate >= where.endDate.gte,
        ),
    },
  };
  return { ...credits, tx: tx as never };
}

const trips = [
  trip('2026-12-10', '2026-12-15'), // planning
  trip('2026-11-25', '2026-11-30'), // active
  trip('2026-11-20', '2026-11-27', { referenceTimeZone: 'Pacific/Honolulu' }), // still active there
  trip('2026-11-20', '2026-11-27', { referenceTimeZone: 'Asia/Tokyo' }), // completed there
  trip('2026-10-01', '2026-10-05'), // completed
  trip('2026-12-20', '2026-12-24', { archivedAt: now }), // archived
  trip('2026-12-20', '2026-12-24', { ownerId: randomUUID() }), // someone else's
];

test('active trips are the owner’s unarchived Planning and Active trips in their own time zone', async () => {
  expect(await countActiveTrips(store(trips).tx, ownerId, now)).toBe(3);
});

test('Free is limited to two active trips and has no Plus features while limits apply', async () => {
  const plan = await resolveAccountPlan(store(trips).tx, ownerId, now, {});
  expect(plan).toMatchObject({
    plan: 'free',
    limitsEnabled: true,
    premium: false,
    trips: { active: 3, maxActive: 2 },
    aiPlanner: { tier: 'free', allowance: 3, maxItineraryDays: 10, maxRealPlaceItems: 12 },
  });
});

test('Plus has every feature and no trip limit', async () => {
  const { tx, models } = store(trips);
  await models.userEntitlement.create({ data: { ownerId, planKey: 'plus', monthlyAnchorAt: now } });
  expect(await resolveAccountPlan(tx, ownerId, now, {})).toMatchObject({
    plan: 'plus',
    premium: true,
    trips: { active: 3, maxActive: null },
    aiPlanner: { allowance: 10, maxRealPlaceItems: 24 },
  });
});

test('switching plan limits off lifts the trip limit and Plus features but not AI cost limits', async () => {
  const plan = await resolveAccountPlan(store(trips).tx, ownerId, now, {
    PLAN_LIMITS_DISABLED: 'true',
  });
  expect(plan).toMatchObject({
    plan: 'free',
    limitsEnabled: false,
    premium: true,
    trips: { active: 3, maxActive: null },
    aiPlanner: { allowance: 3, maxItineraryDays: 10, maxRealPlaceItems: 12 },
  });
});

test.each([
  [undefined, false],
  ['', false],
  ['false', false],
  ['0', false],
  ['true', true],
  [' TRUE ', true],
  ['1', true],
])('PLAN_LIMITS_DISABLED=%j disables plan limits: %s', (value, disabled) => {
  expect(arePlanLimitsDisabled({ PLAN_LIMITS_DISABLED: value })).toBe(disabled);
});
