import type { FastifyReply, FastifyRequest } from 'fastify';
import { timeZoneForCountry } from '@trove/types/countries';
import { z } from 'zod';
import { placeCategorySchema, tripPlanningPreferencesSchema } from '@trove/types';

import { TRIP_CREATE_PLACE_LIMIT } from '../services/trip-create-places.js';
import { getTripOverview } from '../services/trip-overview.js';
import { isValidIanaTimeZone } from '../services/trip-rules.js';
import { getBearerToken, isOwnStoragePath } from '../services/request-auth.js';
import { PublicTripNotFoundError } from '../services/public-itinerary.js';
import { copySharedTrip } from '../services/trip-copies.js';
import {
  createTrip,
  deleteTrip,
  getTrip,
  listTrips,
  setTripArchived,
  tripArchiveIndex,
  TripDateShrinkConfirmationError,
  TripDateConflictError,
  TripDateMoveInvalidLocalTimeError,
  TripNotFoundError,
  TripValidationError,
  updateTrip,
  updateTripExperienceRating,
  updateTripVisibility,
} from '../services/trips.js';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeZoneSchema = z.string().trim().min(1).max(100);
const destinationSchema = z.object({ name: z.string().trim().min(1).max(200) }).strict();
/**
 * The countries a trip visits.
 *
 * The allow-list is the same lookup the profile's home country uses, so a code
 * Trove cannot turn into a time zone is a code it will not store. The cap is
 * generous because the field is a fact about the trip rather than an itinerary:
 * a rail trip across Europe is allowed to name a dozen.
 */
const countriesSchema = z
  .array(
    z
      .string()
      .trim()
      .toUpperCase()
      .refine((code) => timeZoneForCountry(code) !== null, { error: 'unknown_country_code' }),
  )
  .min(1, { error: 'countries_required' })
  .max(20)
  .transform((codes) => [...new Set(codes)]);
const tripFields = {
  planningPreferences: tripPlanningPreferencesSchema.nullable().optional(),
  coverPhotoPath: z.string().trim().max(512).nullable().optional(),
  destinations: z
    .array(destinationSchema)
    .max(20)
    .superRefine((destinations, context) => {
      const names = new Set<string>();

      destinations.forEach((destination, index) => {
        const name = destination.name.toLocaleLowerCase('en');
        if (names.has(name)) {
          context.addIssue({
            code: 'custom',
            message: 'duplicate_destination',
            path: [index, 'name'],
          });
        }
        names.add(name);
      });
    })
    .optional(),
  countries: countriesSchema,
  description: z.string().trim().max(5_000).nullable().optional(),
  deviceTimeZone: timeZoneSchema.optional(),
  endDate: dateSchema,
  name: z.string().trim().min(1).max(120),
  partySize: z.number().int().min(1).max(99).optional(),
  planningReadiness: z.enum(['in_progress', 'ready']).optional(),
  referenceTimeZone: timeZoneSchema.nullable().optional(),
  startDate: dateSchema,
  startingLocation: z.string().trim().max(200).nullable().optional(),
  // Chosen with the rest of the trip; Share remains the dedicated control.
  visibility: z.enum(['private', 'public']).optional(),
} as const;
/** A place the new trip carries, e.g. from an Atlas guide. Never matched to a provider. */
const tripCreatePlaceSchema = z
  .object({
    category: placeCategorySchema.exclude(['other']).optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    name: z.string().trim().min(1).max(200),
    priority: z.enum(['must_go', 'interested', 'maybe']).optional(),
  })
  .strict();
const tripCreateSchema = z
  .object({
    ...tripFields,
    places: z.array(tripCreatePlaceSchema).max(TRIP_CREATE_PLACE_LIMIT).optional(),
  })
  .strict();
const tripUpdateSchema = z
  .object({
    planningPreferences: tripFields.planningPreferences,
    coverPhotoPath: tripFields.coverPhotoPath,
    confirmDateShrink: z.boolean().optional(),
    shrinkRevision: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    noteResolutions: z
      .array(
        z.discriminatedUnion('action', [
          z.object({ dayId: z.uuid(), action: z.literal('discard') }).strict(),
          z
            .object({ dayId: z.uuid(), action: z.literal('append'), targetDayId: z.uuid() })
            .strict(),
        ]),
      )
      .optional(),
    countries: tripFields.countries.optional(),
    description: tripFields.description,
    destinations: tripFields.destinations,
    deviceTimeZone: tripFields.deviceTimeZone,
    endDate: tripFields.endDate.optional(),
    name: tripFields.name.optional(),
    partySize: tripFields.partySize,
    planningReadiness: tripFields.planningReadiness,
    referenceTimeZone: tripFields.referenceTimeZone,
    startDate: tripFields.startDate.optional(),
    startingLocation: tripFields.startingLocation,
    visibility: tripFields.visibility,
  })
  .strict();
const tripParamsSchema = z.object({ tripId: z.uuid() }).strict();
const visibilitySchema = z.object({ visibility: z.enum(['private', 'public']) }).strict();
const experienceRatingSchema = z
  .object({
    note: z.string().trim().max(2_000).nullable().optional(),
    rating: z.number().int().min(1).max(5).nullable(),
  })
  .strict();

function getRequestContext(request: FastifyRequest, reply: FastifyReply) {
  const userId = request.authUserId;
  const accessToken = getBearerToken(request.headers.authorization);

  if (!userId || !accessToken) {
    void reply.code(500).send({ code: 'authentication_context_missing' });
    return null;
  }

  return { accessToken, userId };
}

function handleTripError(error: unknown, reply: FastifyReply) {
  if (error instanceof TripDateConflictError) return reply.code(409).send({ code: error.message });
  if (error instanceof TripNotFoundError) {
    return reply.code(404).send({ code: error.message });
  }
  if (error instanceof TripDateShrinkConfirmationError) {
    return reply.code(409).send({
      affectedItemCount: error.affectedItemCount,
      impact: error.impact,
      code: error.message,
    });
  }
  if (error instanceof TripDateMoveInvalidLocalTimeError) {
    return reply.code(400).send({
      code: error.message,
      itemId: error.itemId,
      itemLabel: error.itemLabel,
      localTime: error.localTime,
      targetDate: error.targetDate,
    });
  }
  if (error instanceof TripValidationError) {
    return reply.code(400).send({ code: error.code });
  }
  throw error;
}

function parseTripId(request: FastifyRequest, reply: FastifyReply) {
  const parsed = tripParamsSchema.safeParse(request.params);
  if (!parsed.success) {
    void reply.code(400).send({ code: 'invalid_trip_id' });
    return null;
  }
  return parsed.data.tripId;
}

export async function listTripsController(request: FastifyRequest, reply: FastifyReply) {
  const context = getRequestContext(request, reply);
  if (!context) return;
  const query = z
    .object({ archived: z.enum(['exclude', 'only', 'include']).default('exclude') })
    .strict()
    .safeParse(request.query);
  if (!query.success) return reply.code(400).send({ code: 'invalid_archive_filter' });
  const [trips, index] = await Promise.all([
    listTrips(context.userId, context.accessToken, query.data.archived),
    tripArchiveIndex(context.userId),
  ]);
  return { trips, ...index };
}

export async function archiveTripController(request: FastifyRequest, reply: FastifyReply) {
  const context = getRequestContext(request, reply);
  const tripId = parseTripId(request, reply);
  if (!context || !tripId) return;
  const body = z.object({ archived: z.boolean() }).strict().safeParse(request.body);
  if (!body.success) return reply.code(400).send({ code: 'invalid_archive_request' });
  try {
    return {
      trip: await setTripArchived(context.userId, context.accessToken, tripId, body.data.archived),
    };
  } catch (error) {
    return handleTripError(error, reply);
  }
}

export async function getTripController(request: FastifyRequest, reply: FastifyReply) {
  const context = getRequestContext(request, reply);
  const tripId = parseTripId(request, reply);
  if (!context || !tripId) return;

  try {
    return { trip: await getTrip(context.userId, context.accessToken, tripId) };
  } catch (error) {
    return handleTripError(error, reply);
  }
}

export async function getTripOverviewController(request: FastifyRequest, reply: FastifyReply) {
  const context = getRequestContext(request, reply);
  const tripId = parseTripId(request, reply);
  if (!context || !tripId) return;
  const parsed = z
    .object({ clockTimeZone: z.string().max(100).refine(isValidIanaTimeZone) })
    .strict()
    .safeParse(request.query);
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_time_zone' });
  try {
    return {
      overview: await getTripOverview(
        context.userId,
        context.accessToken,
        tripId,
        parsed.data.clockTimeZone,
      ),
    };
  } catch (error) {
    return handleTripError(error, reply);
  }
}

export async function createTripController(request: FastifyRequest, reply: FastifyReply) {
  const context = getRequestContext(request, reply);
  if (!context) return;
  const parsed = tripCreateSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_trip' });
  if (parsed.data.coverPhotoPath && !isOwnStoragePath(parsed.data.coverPhotoPath, context.userId)) {
    return reply.code(400).send({ code: 'invalid_cover_photo_path' });
  }

  try {
    const trip = await createTrip(context.userId, context.accessToken, parsed.data);
    return reply.code(201).send({ trip });
  } catch (error) {
    return handleTripError(error, reply);
  }
}

export async function updateTripController(request: FastifyRequest, reply: FastifyReply) {
  const context = getRequestContext(request, reply);
  const tripId = parseTripId(request, reply);
  if (!context || !tripId) return;
  const parsed = tripUpdateSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_trip' });
  if (parsed.data.coverPhotoPath && !isOwnStoragePath(parsed.data.coverPhotoPath, context.userId)) {
    return reply.code(400).send({ code: 'invalid_cover_photo_path' });
  }

  try {
    return { trip: await updateTrip(context.userId, context.accessToken, tripId, parsed.data) };
  } catch (error) {
    return handleTripError(error, reply);
  }
}

export async function updateTripExperienceRatingController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const context = getRequestContext(request, reply);
  const tripId = parseTripId(request, reply);
  if (!context || !tripId) return;
  const parsed = experienceRatingSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_experience_rating' });

  try {
    return {
      trip: await updateTripExperienceRating(
        context.userId,
        context.accessToken,
        tripId,
        parsed.data.rating,
        parsed.data.note,
      ),
    };
  } catch (error) {
    return handleTripError(error, reply);
  }
}

export async function deleteTripController(request: FastifyRequest, reply: FastifyReply) {
  const context = getRequestContext(request, reply);
  const tripId = parseTripId(request, reply);
  if (!context || !tripId) return;

  try {
    await deleteTrip(context.userId, context.accessToken, tripId);
    return reply.code(204).send();
  } catch (error) {
    return handleTripError(error, reply);
  }
}

const tripCopySchema = z.object({ name: tripFields.name, startDate: dateSchema }).strict();

/**
 * Save a copy of a trip someone shared (PRD 8.1). A trip that is not shared
 * answers exactly as a missing one does, the same as the share link itself.
 */
export async function copySharedTripController(request: FastifyRequest, reply: FastifyReply) {
  const context = getRequestContext(request, reply);
  const tripId = parseTripId(request, reply);
  if (!context || !tripId) return;
  const parsed = tripCopySchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_trip' });

  try {
    const trip = await copySharedTrip(context.userId, context.accessToken, tripId, parsed.data);
    return reply.code(201).send({ trip });
  } catch (error) {
    if (error instanceof PublicTripNotFoundError) {
      return reply.code(404).send({ code: 'trip_not_found' });
    }
    return handleTripError(error, reply);
  }
}

export async function updateTripVisibilityController(request: FastifyRequest, reply: FastifyReply) {
  const context = getRequestContext(request, reply);
  const tripId = parseTripId(request, reply);
  if (!context || !tripId) return;
  const parsed = visibilitySchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ code: 'invalid_visibility' });

  try {
    return {
      trip: await updateTripVisibility(
        context.userId,
        context.accessToken,
        tripId,
        parsed.data.visibility,
      ),
    };
  } catch (error) {
    return handleTripError(error, reply);
  }
}
