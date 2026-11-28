import { randomUUID } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';

import { buildApp } from '../src/app.js';
import {
  assertActiveTripLimit,
  hasPlusFeatures,
  PlanLimitError,
} from '../src/services/plan-limits.js';
import { creditModels } from './support/fake-ai-credits.js';

const ownerId = randomUUID();
const now = new Date('2026-11-28T12:00:00.000Z');

type TripRow = {
  id: string;
  ownerId: string;
  archivedAt: Date | null;
  startDate: Date;
  endDate: Date;
  referenceTimeZone: string;
};

const trip = (startDate: string, endDate: string, overrides: Partial<TripRow> = {}): TripRow => ({
  id: randomUUID(),
  ownerId,
  archivedAt: null,
  startDate: new Date(`${startDate}T00:00:00Z`),
  endDate: new Date(`${endDate}T00:00:00Z`),
  referenceTimeZone: 'UTC',
  ...overrides,
});

const upcoming = () => trip('2026-12-10', '2026-12-15');
const past = () => trip('2026-10-01', '2026-10-05');

async function store(trips: TripRow[], planKey?: string) {
  const credits = creditModels(now);
  if (planKey)
    await credits.models.userEntitlement.create({
      data: { ownerId, planKey, monthlyAnchorAt: now },
    });
  const tx = {
    ...credits.models,
    trip: {
      findFirst: async ({ where }: { where: { id: string; ownerId: string } }) =>
        trips.find((row) => row.id === where.id && row.ownerId === where.ownerId) ?? null,
      findMany: async ({ where }: { where: { ownerId: string; endDate: { gte: Date } } }) =>
        trips.filter(
          (row) =>
            row.ownerId === where.ownerId &&
            row.archivedAt === null &&
            row.endDate >= where.endDate.gte,
        ),
    },
  };
  return tx as never;
}

afterEach(() => vi.unstubAllEnvs());

test('Free refuses a third active trip and the refusal names the limit', async () => {
  const added = upcoming();
  await expect(
    assertActiveTripLimit(await store([upcoming(), upcoming(), added]), ownerId, added.id, now, {}),
  ).rejects.toMatchObject({ code: 'trip_limit_reached', maxActive: 2, statusCode: 403 });
});

test('Free accepts a second active trip', async () => {
  const added = upcoming();
  await expect(
    assertActiveTripLimit(await store([upcoming(), past(), added]), ownerId, added.id, now, {}),
  ).resolves.toBeUndefined();
});

test('a completed trip never takes a slot, even on an account already over the limit', async () => {
  const added = past();
  const trips = [upcoming(), upcoming(), upcoming(), added];
  await expect(
    assertActiveTripLimit(await store(trips), ownerId, added.id, now, {}),
  ).resolves.toBeUndefined();
});

test('archived trips do not count toward the limit', async () => {
  const added = upcoming();
  const trips = [upcoming(), trip('2026-12-20', '2026-12-24', { archivedAt: now }), added];
  await expect(
    assertActiveTripLimit(await store(trips), ownerId, added.id, now, {}),
  ).resolves.toBeUndefined();
});

test('Plus and switched-off limits never refuse a trip', async () => {
  const added = upcoming();
  const trips = [upcoming(), upcoming(), upcoming(), added];
  await expect(
    assertActiveTripLimit(await store(trips, 'plus'), ownerId, added.id, now, {}),
  ).resolves.toBeUndefined();
  await expect(
    assertActiveTripLimit(await store(trips), ownerId, added.id, now, {
      PLAN_LIMITS_DISABLED: '1',
    }),
  ).resolves.toBeUndefined();
});

function entitlements(row: { planKey: string; subscriptionStatus: string } | null) {
  return { userEntitlement: { findUnique: async () => row } } as never;
}

test.each([
  [null, false],
  [{ planKey: 'free', subscriptionStatus: 'active' }, false],
  [{ planKey: 'plus', subscriptionStatus: 'active' }, true],
  [{ planKey: 'plus', subscriptionStatus: 'inactive' }, false],
])('Plus features for %j: %s', async (row, expected) => {
  expect(await hasPlusFeatures(ownerId, { prisma: entitlements(row), environment: {} })).toBe(
    expected,
  );
});

test('switching plan limits off gives every account Plus features', async () => {
  expect(
    await hasPlusFeatures(ownerId, {
      prisma: entitlements(null),
      environment: { PLAN_LIMITS_DISABLED: 'true' },
    }),
  ).toBe(true);
});

test('a plan limit reaches the client as a 403 with its code, not a server error', async () => {
  const app = buildApp();
  app.get('/__limit', async () => {
    throw new PlanLimitError('trip_limit_reached', 2);
  });
  try {
    const response = await app.inject({ url: '/__limit' });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toEqual({ code: 'trip_limit_reached', maxActive: 2 });
  } finally {
    await app.close();
  }
});
