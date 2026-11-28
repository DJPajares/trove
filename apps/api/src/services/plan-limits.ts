import { getPrismaClient } from '@trove/db';
import type { FastifyReply, FastifyRequest } from 'fastify';

import { arePlanLimitsDisabled } from '../environment.js';
import { countActiveTrips } from './account-plan.js';
import { lockAiCreditOwner, type CreditTransaction } from './ai-planner-credits.js';
import { asPlanKey, getPlanEntitlements } from './plan-entitlements.js';
import { resolveUserEntitlements } from './user-entitlements.js';
import { deriveTripLifecycle, formatDateOnly } from './trip-rules.js';

type Environment = Record<string, string | undefined>;

/** A plan limit (PRD 42.2). Answered as 403 with the code, never as a server error. */
export class PlanLimitError extends Error {
  readonly statusCode = 403;

  constructor(
    public readonly code: 'trip_limit_reached' | 'plan_required',
    public readonly maxActive: number | null = null,
  ) {
    super(code);
  }
}

/**
 * Serializes every path that adds an active trip for one owner, so two
 * additions cannot both see a free slot. It is the lock credit accounting uses;
 * take it first in the transaction. While plan limits are switched off nothing
 * is counted, so nothing is locked either.
 */
export async function lockTripOwner(
  tx: CreditTransaction,
  ownerId: string,
  environment: Environment = process.env,
) {
  if (arePlanLimitsDisabled(environment)) return;
  await lockAiCreditOwner(tx, ownerId);
}

/**
 * Called after a trip is added or restored, inside the same transaction and
 * under `lockTripOwner`, so the count includes it and a refusal rolls it back.
 * Only an addition is refused: an account already over the limit keeps every
 * trip it has, and adding a completed trip never takes a slot.
 */
export async function assertActiveTripLimit(
  tx: CreditTransaction,
  ownerId: string,
  tripId: string,
  now: Date,
  environment: Environment = process.env,
) {
  if (arePlanLimitsDisabled(environment)) return;
  const { entitlements } = await resolveUserEntitlements(tx, ownerId, now);
  const maxActive = entitlements.trips.maxActive;
  if (maxActive === null) return;
  const trip = await tx.trip.findFirst({
    where: { id: tripId, ownerId },
    select: { archivedAt: true, endDate: true, referenceTimeZone: true, startDate: true },
  });
  if (!trip || trip.archivedAt) return;
  const lifecycle = deriveTripLifecycle(
    formatDateOnly(trip.startDate),
    formatDateOnly(trip.endDate),
    trip.referenceTimeZone,
    now,
  );
  if (lifecycle === 'completed') return;
  if ((await countActiveTrips(tx, ownerId, now)) > maxActive)
    throw new PlanLimitError('trip_limit_reached', maxActive);
}

/**
 * Whether the account has the Plus features of PRD 42.1 right now. A read of
 * the assignment only: no lock and no write, as it guards ordinary reads.
 */
export async function hasPlusFeatures(
  ownerId: string,
  options: { prisma?: ReturnType<typeof getPrismaClient>; environment?: Environment } = {},
) {
  if (arePlanLimitsDisabled(options.environment ?? process.env)) return true;
  const account = await (options.prisma ?? getPrismaClient()).userEntitlement.findUnique({
    where: { ownerId },
    select: { planKey: true, subscriptionStatus: true },
  });
  if (!account || account.subscriptionStatus !== 'active') return false;
  return getPlanEntitlements(asPlanKey(account.planKey)).premium;
}

/** Route preHandler for a Plus feature. Runs after `requireAuthenticatedUser`. */
export async function requirePlusFeatures(request: FastifyRequest, reply: FastifyReply) {
  if (!request.authUserId) return reply.code(401).send({ code: 'unauthorized' });
  if (!(await hasPlusFeatures(request.authUserId)))
    return reply.code(403).send({ code: 'plan_required' });
}
