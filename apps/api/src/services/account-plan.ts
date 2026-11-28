import { getPrismaClient } from '@trove/db';
import type { AccountPlanSnapshot } from '@trove/types';

import { arePlanLimitsDisabled } from '../environment.js';
import {
  creditSnapshot,
  lockAiCreditOwner,
  reconcileOwnerAiCredits,
  resolveAiCreditPeriod,
  type CreditTransaction,
} from './ai-planner-credits.js';
import { deriveTripLifecycle, formatDateOnly } from './trip-rules.js';

/**
 * Trips that are not archived and are still Planning or Active in their own
 * reference time zone (PRD 6.1, 42.2). A local date is at most a day behind
 * UTC, so trips that ended before yesterday in UTC are completed everywhere and
 * never need loading.
 */
export async function countActiveTrips(tx: CreditTransaction, ownerId: string, now: Date) {
  const yesterday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1),
  );
  const trips = await tx.trip.findMany({
    where: { ownerId, archivedAt: null, endDate: { gte: yesterday } },
    select: { startDate: true, endDate: true, referenceTimeZone: true },
  });
  return trips.filter(
    (trip) =>
      deriveTripLifecycle(
        formatDateOnly(trip.startDate),
        formatDateOnly(trip.endDate),
        trip.referenceTimeZone,
        now,
      ) !== 'completed',
  ).length;
}

/**
 * Run under the owner lock (`lockAiCreditOwner`) so credits are reconciled
 * against settled balances. That lock covers credit state only: a caller that
 * enforces the active-trip limit must also take it in every path that adds a
 * trip, or two concurrent additions can both see a free slot.
 */
export async function resolveAccountPlan(
  tx: CreditTransaction,
  ownerId: string,
  now: Date,
  environment: Record<string, string | undefined> = process.env,
): Promise<AccountPlanSnapshot> {
  const resolved = await resolveAiCreditPeriod(tx, ownerId, now);
  const limitsEnabled = !arePlanLimitsDisabled(environment);
  const { entitlements } = resolved;
  return {
    plan: resolved.effectivePlan,
    limitsEnabled,
    premium: !limitsEnabled || entitlements.premium,
    aiPlanner: creditSnapshot(resolved),
    trips: {
      active: await countActiveTrips(tx, ownerId, now),
      maxActive: limitsEnabled ? entitlements.trips.maxActive : null,
    },
  };
}

export async function getAccountPlan(
  ownerId: string,
  options: {
    prisma?: ReturnType<typeof getPrismaClient>;
    now?: Date;
    environment?: Record<string, string | undefined>;
  } = {},
) {
  return (options.prisma ?? getPrismaClient()).$transaction(async (tx) => {
    await lockAiCreditOwner(tx, ownerId);
    const now = options.now ?? new Date();
    await reconcileOwnerAiCredits(tx, ownerId, now);
    return resolveAccountPlan(tx, ownerId, now, options.environment);
  });
}
