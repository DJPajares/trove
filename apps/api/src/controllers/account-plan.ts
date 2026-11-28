import type { FastifyReply, FastifyRequest } from 'fastify';

import { getAccountPlan } from '../services/account-plan.js';
import { EntitlementError } from '../services/plan-entitlements.js';

export async function getAccountPlanController(request: FastifyRequest, reply: FastifyReply) {
  const ownerId = request.authUserId;
  if (!ownerId) return reply.code(500).send({ code: 'authentication_context_missing' });
  try {
    return { plan: await getAccountPlan(ownerId) };
  } catch (error) {
    if (!(error instanceof EntitlementError)) throw error;
    return reply.code(error.statusCode).send({ code: error.code });
  }
}
