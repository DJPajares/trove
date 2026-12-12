import type { FastifyReply, FastifyRequest } from 'fastify';

import { getAuthenticatedUserId } from './supabase-auth.js';
import { requireUnarchivedTrip } from './trip-archive.js';

export function getBearerToken(authorization: string | undefined) {
  const match = authorization?.match(/^Bearer\s+(.+)$/i);

  return match?.[1] ?? null;
}

/**
 * Whether a storage path a client sent sits inside that user's own folder.
 * The prefix alone is not enough: `<id>/../<other-id>/photo.jpg` starts with
 * the caller's id but names someone else's object once a path is resolved.
 */
export function isOwnStoragePath(path: string, userId: string) {
  return (
    path.startsWith(`${userId}/`) &&
    !path.includes('\\') &&
    !path.split('/').some((segment) => segment === '..' || segment === '.')
  );
}

export async function requireAuthenticatedUser(request: FastifyRequest, reply: FastifyReply) {
  const accessToken = getBearerToken(request.headers.authorization);

  if (!accessToken) {
    return reply.code(401).send({ code: 'unauthorized' });
  }

  const authentication = await getAuthenticatedUserId(accessToken);

  if (authentication.reason === 'configuration') {
    return reply.code(500).send({ code: 'authentication_configuration_missing' });
  }

  if (!authentication.userId) {
    return reply.code(401).send({ code: 'unauthorized' });
  }

  request.authUserId = authentication.userId;
  await requireUnarchivedTrip(request, reply);
}
