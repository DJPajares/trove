import { relinkExpensesToDays } from './expenses.js';
import { createTripPlacesInTransaction, type TripCreatePlace } from './trip-create-places.js';
import { tripStayInclude } from './day-stay.js';
import { refreshDayDefaultTimeZone } from './itineraries.js';
import {
  stayLeaveDate,
  readTripPlanningPreferences,
  effectiveTripPace,
  type TripPlanningPreferences,
  reassignedDayNotes,
  type DayNoteResolution,
  type TripShrinkImpact,
} from '@trove/types';
import { hasShrinkContent, tripShrinkImpact } from './trip-shrink.js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getPrismaClient, Prisma } from '@trove/db';
import { archiveWhere, type ArchiveFilter } from './trip-archive.js';

import { floatingLocalTimeToInstant, formatLocalTime } from './itinerary-rules.js';
import { MEMORY_PHOTOS_BUCKET } from './memories.js';
import { resolvedPlaceTimeZone } from './place-data.js';
import { RESERVATION_DOCUMENTS_BUCKET } from './reservations.js';
import { attemptNewTripMediaCleanup } from './trip-media-cleanup.js';
import {
  selectTripMemoryPreview,
  TRIP_MEMORY_PREVIEW_LIMIT,
  type MemoryPreviewPhotoRecord,
} from './trip-memory-preview.js';
import { placeProviderRefInclude, serializeCanonicalPlace } from './place-serializer.js';
import { createAuthenticatedSupabaseClient } from './supabase-auth.js';
import {
  calculateItineraryCoverage,
  calculateTripPreparedness,
  dayOffset,
  deriveTripLifecycle,
  enumerateDateRange,
  formatDateOnly,
  getDateRangeChanges,
  isValidIanaTimeZone,
  parseDateOnly,
  resolveCountryPrimaryTimeZone,
  resolveTripWeatherLocation,
  resolveTripTimeZone,
  shiftDateOnly,
  tripCopyCredit,
  tripVisibilityWrite,
} from './trip-rules.js';
import { assertActiveTripLimit, lockTripOwner } from './plan-limits.js';

export const TRIP_COVERS_BUCKET = 'trip-covers';

export type TripDestinationInput = { name: string };

export type TripCreate = {
  planningPreferences?: TripPlanningPreferences | null;
  /** ISO 3166-1 alpha-2, already validated and de-duplicated by the controller. */
  countries?: string[];
  coverPhotoPath?: string | null;
  description?: string | null;
  destinations?: TripDestinationInput[];
  deviceTimeZone?: string;
  endDate: string;
  name: string;
  partySize?: number;
  planningReadiness?: 'in_progress' | 'ready';
  referenceTimeZone?: string | null;
  startDate: string;
  startingLocation?: string | null;
  /** Who can read the trip: private, or public through its read-only link (PRD 8.2). */
  visibility?: 'private' | 'public';
  /** Places the new trip carries from the start, created in the same transaction. */
  places?: TripCreatePlace[];
};

export type TripUpdate = Partial<Omit<TripCreate, 'places'>> & {
  confirmDateShrink?: boolean;
  shrinkRevision?: string;
  noteResolutions?: DayNoteResolution[];
};

export class TripDateConflictError extends Error {
  constructor() {
    super('trip_date_conflict');
  }
}

export class TripNotFoundError extends Error {
  constructor() {
    super('trip_not_found');
  }
}

export class TripValidationError extends Error {
  constructor(
    public readonly code:
      | 'invalid_date'
      | 'invalid_date_range'
      | 'invalid_time_zone'
      | 'invalid_note_resolution'
      | 'note_resolution_required'
      | 'reassigned_notes_too_long',
  ) {
    super(code);
  }
}

export class TripDateShrinkConfirmationError extends Error {
  constructor(
    public readonly affectedItemCount: number,
    public readonly impact: TripShrinkImpact,
  ) {
    super('trip_date_shrink_confirmation_required');
  }
}

export class TripDateMoveInvalidLocalTimeError extends Error {
  constructor(
    public readonly itemId: string,
    public readonly itemLabel: string | null,
    public readonly targetDate: string,
    public readonly localTime: string,
  ) {
    super('trip_date_move_invalid_local_time');
  }
}

const tripInclude = {
  ...tripStayInclude({ select: { id: true } }),
  // Lets completed-trip surfaces offer Memories only when there are some to open.
  _count: { select: { memories: true, dayExperiences: true } },
  destinations: {
    include: { place: { include: placeProviderRefInclude } },
    orderBy: { position: 'asc' as const },
  },
  itineraryDays: {
    orderBy: { date: 'asc' as const },
    select: {
      // The stay columns, linked bookings and dated bookings are what
      // `hasStay` reads, following `day-stay.ts`. A booking without a linked
      // place still counts here: the traveller has somewhere to sleep even when
      // routing cannot locate it.
      _count: { select: { accommodationReservations: true, items: true } },
      dailyBaseDepartureTripPlaceId: true,
      dailyBaseTripPlaceId: true,
      stayStartMode: true,
      stayEndMode: true,
      date: true,
    },
  },
  owner: true,
  reservations: {
    where: { type: 'ACCOMMODATION' as const },
    select: { checkInDate: true, checkOutDate: true },
  },
  startingPlace: { include: placeProviderRefInclude },
} as const;

type TripRecord = Awaited<ReturnType<typeof findOwnedTrip>>;

const memoryPreviewPhotoSelect = { contentType: true, id: true, path: true } as const;

/**
 * The library's own read: the trip, plus the few photographs a finished trip
 * is remembered by (`selectTripMemoryPreview`). Only the list asks for these -
 * a trip's own screens read its Memories from the journal's endpoint - and a
 * trip without photographed Memories costs nothing beyond the empty relation.
 *
 * One more memory than the limit, so a story cover that is also a Highlight's
 * first photograph still leaves a full fan once the repeat is dropped.
 */
const libraryTripInclude = {
  ...tripInclude,
  memories: {
    where: { photos: { some: {} } },
    orderBy: [
      { isHighlight: 'desc' as const },
      { highlightPosition: 'asc' as const },
      { capturedInstant: 'asc' as const },
    ],
    take: TRIP_MEMORY_PREVIEW_LIMIT + 1,
    select: {
      photos: {
        orderBy: { position: 'asc' as const },
        take: 1,
        select: memoryPreviewPhotoSelect,
      },
    },
  },
  storyCoverPhoto: { select: memoryPreviewPhotoSelect },
} satisfies Prisma.TripInclude;

/**
 * Signs a finished trip's preview photographs in one request. A photograph
 * whose link cannot be made is left out rather than sent broken: the library
 * falls back to the trip's cover, which is what it shows without any.
 */
export async function createMemoryPreview(
  supabase: SupabaseClient | null,
  photos: MemoryPreviewPhotoRecord[],
) {
  if (!supabase || !photos.length) return [];

  const { data, error } = await supabase.storage.from(MEMORY_PHOTOS_BUCKET).createSignedUrls(
    photos.map((photo) => photo.path),
    60 * 60,
  );
  if (error || !data) return [];

  return photos.flatMap((photo, index) => {
    const signed = data[index];
    return signed?.signedUrl && !signed.error
      ? [{ contentType: photo.contentType, id: photo.id, url: signed.signedUrl }]
      : [];
  });
}

function mapReadiness(value: string) {
  return value === 'READY' ? ('ready' as const) : ('in_progress' as const);
}

/**
 * Only the two states a traveller can actually choose. `SHARED` is scaffolding
 * for named collaborators, which nothing implements yet, and reporting it as
 * anything other than private would tell the owner their trip is out in the
 * world when it is not.
 */
function mapVisibility(value: string) {
  return value === 'PUBLIC' ? ('public' as const) : ('private' as const);
}

function mapTimeZoneSource(value: string) {
  const values: Record<string, string> = {
    COUNTRY: 'country',
    DESTINATION: 'destination',
    DEVICE_FALLBACK: 'device_fallback',
    EXPLICIT: 'explicit',
    PROFILE_HOME: 'profile_home',
    STARTING_LOCATION: 'starting_location',
  };

  return values[value] ?? 'device_fallback';
}

async function createCoverUrl(supabase: SupabaseClient | null, coverPhotoPath: string | null) {
  if (!supabase || !coverPhotoPath) return null;

  const { data, error } = await supabase.storage
    .from(TRIP_COVERS_BUCKET)
    .createSignedUrl(coverPhotoPath, 60 * 60);

  return error ? null : data.signedUrl;
}

async function serializeTrip(
  trip: NonNullable<TripRecord>,
  supabase: SupabaseClient | null,
  now = new Date(),
  memoryPreview?: MemoryPreviewPhotoRecord[],
) {
  const startDate = formatDateOnly(trip.startDate);
  const endDate = formatDateOnly(trip.endDate);
  const lifecycle = deriveTripLifecycle(startDate, endDate, trip.referenceTimeZone, now);
  const effectiveStartingPlace = trip.startingPlace;
  const itineraryDays = (trip.itineraryDays ?? []).map((day) => ({
    date: day.date,
    hasStay:
      day.stayStartMode === 'NONE' && day.stayEndMode === 'NONE'
        ? false
        : trip.defaultStayTripPlaceId !== null ||
          trip.stayRanges.some(
            (range) =>
              range.startDate <= day.date &&
              formatDateOnly(day.date) <=
                stayLeaveDate({
                  startDate: formatDateOnly(range.startDate),
                  endDate: formatDateOnly(range.endDate),
                }),
          ) ||
          day.dailyBaseTripPlaceId !== null ||
          day.dailyBaseDepartureTripPlaceId !== null ||
          day._count.accommodationReservations > 0 ||
          // A dated booking covers the nights from check-in until check-out.
          (trip.reservations ?? []).some(
            (stay) =>
              stay.checkInDate !== null &&
              stay.checkOutDate !== null &&
              stay.checkInDate.getTime() <= day.date.getTime() &&
              day.date.getTime() < stay.checkOutDate.getTime(),
          ),
    scheduledItemCount: day._count.items,
  }));
  const itineraryCoverage = calculateItineraryCoverage(startDate, endDate, itineraryDays);
  const tripPreparedness = calculateTripPreparedness(startDate, endDate, itineraryDays);

  /**
   * One pass over the destinations, feeding both the weather location and the
   * serialized destinations.
   *
   * Their coordinates were already being resolved here for weather; the trip's
   * own screens now draw on them too, to state how far apart a trip's stops
   * are. Resolving them twice would be two passes over the same records for the
   * same answer - and the coordinates are read from the Place rows this query
   * already loaded, so neither pass reaches a provider.
   */
  const destinations = trip.destinations.map((destination) => {
    const { location } = serializeCanonicalPlace({
      ...destination.place,
      providerRefs: destination.place.providerRefs ?? [],
    });

    return {
      // Weather keeps the whole canonical location, whose own time zone is one
      // of the fallbacks it resolves a reading against. The payload below takes
      // the coordinates alone: they answer how far apart the stops are, and a
      // second copy of the zone there would be a field nothing reads.
      location,
      timeZone: destination.timeZone,
      serialized: {
        id: destination.id,
        location: location ? { latitude: location.latitude, longitude: location.longitude } : null,
        name: destination.place.customName ?? '',
        placeId: destination.placeId,
        position: destination.position,
        timeZone: destination.timeZone,
      },
    };
  });

  const weatherLocation = resolveTripWeatherLocation(
    destinations.map(({ location, timeZone }) => ({ location, timeZone })),
    trip.referenceTimeZone,
  );

  return {
    planningPreferences: readTripPlanningPreferences(trip.planningPreferences),
    archivedAt: trip.archivedAt?.toISOString() ?? null,
    basedOn: tripCopyCredit(trip),
    effectivePace: effectiveTripPace(readTripPlanningPreferences(trip.planningPreferences)),
    countries: trip.countries,
    coverPhotoPath: trip.coverPhotoPath,
    coverPhotoUrl: await createCoverUrl(supabase, trip.coverPhotoPath),
    createdAt: trip.createdAt.toISOString(),
    description: trip.description,
    destinations: destinations.map(({ serialized }) => serialized),
    endDate,
    experienceNote: trip.experienceNote,
    experienceRating: trip.experienceRating,
    id: trip.id,
    itineraryCoverage,
    lifecycle,
    memoryCount: trip._count.memories,
    // Only the library asks, and only a finished trip is shown by its photographs.
    ...(memoryPreview
      ? {
          memoryPhotos:
            lifecycle === 'completed' ? await createMemoryPreview(supabase, memoryPreview) : [],
        }
      : {}),
    hasStoryContent: trip._count.memories > 0 || trip._count.dayExperiences > 0,
    name: trip.name,
    partySize: trip.partySize,
    planningReadiness: mapReadiness(trip.planningReadiness),
    referenceTimeZone: trip.referenceTimeZone,
    referenceTimeZoneSource: mapTimeZoneSource(trip.referenceTimeZoneSource),
    startDate,
    startingLocation: effectiveStartingPlace
      ? {
          isOverride: Boolean(trip.startingPlace),
          name: effectiveStartingPlace.customName ?? '',
          placeId: effectiveStartingPlace.id,
        }
      : null,
    startingLocationOverride: trip.startingPlace?.customName ?? null,
    tripPreparedness,
    updatedAt: trip.updatedAt.toISOString(),
    visibility: mapVisibility(trip.visibility),
    weatherLocation,
  };
}

async function findOwnedTrip(userId: string, tripId: string) {
  return getPrismaClient().trip.findFirst({
    where: { id: tripId, ownerId: userId },
    include: tripInclude,
  });
}

/** Preflight only retained floating plans, before any day or item is written. */
async function deriveMovedFloatingInstants(
  transaction: Prisma.TransactionClient,
  tripId: string,
  targetDates: Map<string, string>,
  retainedDayIds: string[],
  updatedReferenceTimeZone: string | null,
) {
  if (!retainedDayIds.length) return [];
  const timedItems = await transaction.itineraryItem.findMany({
    where: {
      tripId,
      itineraryDayId: { in: retainedDayIds },
      localStartTime: { not: null },
      timeSemantics: 'FLOATING_LOCAL',
    },
    select: {
      customLabel: true,
      id: true,
      itineraryDayId: true,
      localStartTime: true,
      timeZone: true,
      itineraryDay: { select: { defaultTimeZone: true, defaultTimeZoneSource: true } },
      tripPlace: { select: { place: { select: { customName: true, providerLabel: true } } } },
    },
  });

  const rows: Prisma.Sql[] = [];

  for (const item of timedItems) {
    if (!item.itineraryDayId || !item.itineraryDay) continue;
    const localTime = formatLocalTime(item.localStartTime);
    if (!localTime) continue;

    const date = targetDates.get(item.itineraryDayId);
    if (!date) continue;
    const timeZone =
      item.timeZone ??
      (item.itineraryDay.defaultTimeZoneSource === 'TRIP_REFERENCE' && updatedReferenceTimeZone
        ? updatedReferenceTimeZone
        : item.itineraryDay.defaultTimeZone);
    if (!isValidIanaTimeZone(timeZone)) throw new TripValidationError('invalid_time_zone');
    let startInstant: Date;
    try {
      startInstant = floatingLocalTimeToInstant(date, localTime, timeZone);
    } catch {
      throw new TripDateMoveInvalidLocalTimeError(
        item.id,
        item.customLabel ??
          item.tripPlace?.place.customName ??
          item.tripPlace?.place.providerLabel ??
          null,
        date,
        localTime,
      );
    }

    rows.push(Prisma.sql`(${item.id}::uuid, ${startInstant}::timestamptz)`);
  }

  return rows;
}

async function writeMovedFloatingInstants(
  transaction: Prisma.TransactionClient,
  rows: Prisma.Sql[],
) {
  if (!rows.length) return;

  // One statement rather than one per item. Each instant was worked out above
  // and none of them depend on each other, so the only thing the old loop was
  // buying was a round trip apiece - and a fortnight of well-planned days is
  // hundreds of them, in series, inside a transaction the traveller is waiting
  // on.
  await transaction.$executeRaw(Prisma.sql`
    UPDATE "trove"."itinerary_items" AS item
    SET "start_instant" = source.instant
    FROM (VALUES ${Prisma.join(rows)}) AS source(id, instant)
    WHERE item."id" = source.id
  `);
}

function normalizeTripDates(startDate: string, endDate: string) {
  try {
    const start = parseDateOnly(startDate);
    const end = parseDateOnly(endDate);

    if (end < start) throw new TripValidationError('invalid_date_range');
    return { end, start };
  } catch (error) {
    if (error instanceof TripValidationError) throw error;
    throw new TripValidationError('invalid_date');
  }
}

function assertTimeZone(timeZone: string | null | undefined) {
  if (timeZone === undefined || timeZone === null) return;
  if (!isValidIanaTimeZone(timeZone)) throw new TripValidationError('invalid_time_zone');
}

async function findOrCreateCustomPlace(
  transaction: Prisma.TransactionClient,
  userId: string,
  name: string,
  inferredTimeZone: string | null = null,
) {
  const customName = name.trim();
  const existing = await transaction.place.findFirst({
    where: {
      customName: { equals: customName, mode: 'insensitive' },
      kind: 'CUSTOM',
      ownerId: userId,
    },
  });

  if (existing) {
    // A saved custom Location or a previously resolved Place is more specific
    // than a country default. Only fill an unresolved value; never overwrite it.
    if (!existing.customTimeZone && inferredTimeZone) {
      return transaction.place.update({
        where: { id: existing.id },
        data: { customTimeZone: inferredTimeZone },
      });
    }
    return existing;
  }

  return transaction.place.create({
    data: {
      customName,
      customTimeZone: inferredTimeZone,
      kind: 'CUSTOM',
      ownerId: userId,
    },
  });
}

/** The same lookup for callers outside this file, which only need the Place's id. */
export async function findOrCreateOwnedCustomPlace(
  transaction: Prisma.TransactionClient,
  userId: string,
  name: string,
  inferredTimeZone: string | null = null,
): Promise<{ id: string }> {
  const place = await findOrCreateCustomPlace(transaction, userId, name, inferredTimeZone);
  return { id: place.id };
}

function toTimeZoneCandidate(
  place: { customTimeZone: string | null; id: string; kind: 'CUSTOM' | 'PROVIDER' } | null,
) {
  return place ? { placeId: place.id, timeZone: resolvedPlaceTimeZone(place) } : null;
}

/**
 * The traveller's home as a time zone candidate. It is a country rather than a
 * place, so it names no place id - the trip records the zone without pointing
 * at a row that does not exist.
 */
function toProfileHomeCandidate(profile: { homeTimeZone: string | null }) {
  return profile.homeTimeZone ? { placeId: null, timeZone: profile.homeTimeZone } : null;
}

export async function listTrips(
  userId: string,
  accessToken: string,
  archive: ArchiveFilter = 'exclude',
) {
  const trips = await getPrismaClient().trip.findMany({
    where: { ownerId: userId, ...archiveWhere(archive) },
    include: libraryTripInclude,
    orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
  });
  const supabase = createAuthenticatedSupabaseClient(accessToken);
  const now = new Date();

  return Promise.all(
    trips.map((trip) =>
      serializeTrip(
        trip,
        supabase,
        now,
        selectTripMemoryPreview(trip.storyCoverPhoto, trip.memories),
      ),
    ),
  );
}

export async function setTripArchived(
  userId: string,
  accessToken: string,
  tripId: string,
  archived: boolean,
) {
  await getPrismaClient().$transaction(async (tx) => {
    // Restoring adds a trip back to the active ones (PRD 42.2).
    if (!archived) await lockTripOwner(tx, userId);
    const rows = await tx.$queryRaw<
      Array<{ archived_at: Date | null }>
    >`SELECT archived_at FROM trove.trips WHERE id = ${tripId}::uuid AND owner_id = ${userId}::uuid FOR UPDATE`;
    if (!rows.length) throw new TripNotFoundError();
    if (Boolean(rows[0]!.archived_at) === archived) return;
    await tx.trip.update({
      where: { id: tripId },
      data: { archivedAt: archived ? new Date() : null },
    });
    if (!archived) await assertActiveTripLimit(tx, userId, tripId, new Date());
  });
  return getTrip(userId, accessToken, tripId);
}

export async function tripArchiveIndex(userId: string) {
  const rows = await getPrismaClient().trip.findMany({
    where: { ownerId: userId },
    select: { id: true, archivedAt: true },
  });
  return {
    ownedTripIds: rows.map((trip) => trip.id),
    archivedTripCount: rows.filter((trip) => trip.archivedAt).length,
  };
}

export async function getTrip(userId: string, accessToken: string, tripId: string) {
  const trip = await findOwnedTrip(userId, tripId);
  if (!trip) throw new TripNotFoundError();

  return serializeTrip(trip, createAuthenticatedSupabaseClient(accessToken));
}

export async function createTrip(userId: string, accessToken: string, input: TripCreate) {
  const prisma = getPrismaClient();
  const { end, start } = normalizeTripDates(input.startDate, input.endDate);
  assertTimeZone(input.referenceTimeZone);

  await prisma.profile.upsert({ where: { id: userId }, create: { id: userId }, update: {} });

  const tripId = await prisma.$transaction(async (transaction) => {
    await lockTripOwner(transaction, userId);
    const profile = await transaction.profile.findUniqueOrThrow({
      where: { id: userId },
    });
    const destinations = await Promise.all(
      (input.destinations ?? []).map((destination) =>
        findOrCreateCustomPlace(
          transaction,
          userId,
          destination.name,
          resolveCountryPrimaryTimeZone(destination.name),
        ),
      ),
    );
    const startingPlace = input.startingLocation?.trim()
      ? await findOrCreateCustomPlace(transaction, userId, input.startingLocation)
      : null;
    const timeZone = resolveTripTimeZone({
      countries: input.countries,
      destinations: destinations.map((place) => ({
        placeId: place.id,
        timeZone: resolvedPlaceTimeZone(place),
      })),
      deviceTimeZone: input.deviceTimeZone ?? 'UTC',
      explicitTimeZone: input.referenceTimeZone,
      profileHome: toProfileHomeCandidate(profile),
      startingLocation: toTimeZoneCandidate(startingPlace),
    });
    const trip = await transaction.trip.create({
      data: {
        planningPreferences: input.planningPreferences ?? Prisma.DbNull,
        countries: input.countries ?? [],
        coverPhotoPath: input.coverPhotoPath ?? null,
        creatorId: userId,
        description: input.description?.trim() || null,
        endDate: end,
        name: input.name.trim(),
        ownerId: userId,
        partySize: input.partySize ?? 1,
        planningReadiness: input.planningReadiness === 'ready' ? 'READY' : 'IN_PROGRESS',
        referenceTimeZone: timeZone.timeZone,
        referenceTimeZoneSource: timeZone.source,
        referenceTimeZoneSourcePlaceId: timeZone.sourcePlaceId,
        startDate: start,
        startingPlaceId: startingPlace?.id ?? null,
        // Private unless the traveller chose otherwise when creating it.
        ...tripVisibilityWrite(input.visibility ?? 'private', null),
      },
    });

    if (destinations.length) {
      await transaction.tripDestination.createMany({
        data: destinations.map((place, position) => {
          const destinationTimeZone = resolvedPlaceTimeZone(place);
          return {
            placeId: place.id,
            position,
            timeZone: destinationTimeZone,
            timeZoneResolvedAt: destinationTimeZone ? new Date() : null,
            tripId: trip.id,
          };
        }),
      });
    }

    await transaction.itineraryDay.createMany({
      data: enumerateDateRange(input.startDate, input.endDate).map((date) => ({
        date: parseDateOnly(date),
        defaultTimeZone: timeZone.timeZone,
        defaultTimeZoneSource: 'TRIP_REFERENCE',
        tripId: trip.id,
      })),
    });

    if (input.places?.length) {
      await createTripPlacesInTransaction(transaction, userId, trip.id, input.places);
    }

    await assertActiveTripLimit(transaction, userId, trip.id, new Date());
    return trip.id;
  });

  return getTrip(userId, accessToken, tripId);
}

export async function updateTrip(
  userId: string,
  accessToken: string,
  tripId: string,
  input: TripUpdate,
) {
  const prisma = getPrismaClient();
  assertTimeZone(input.referenceTimeZone);

  await prisma
    .$transaction(
      async (transaction) => {
        // New dates can turn a completed trip into an active one (PRD 42.2).
        const movesDates = input.startDate !== undefined || input.endDate !== undefined;
        if (movesDates) await lockTripOwner(transaction, userId);
        const current = await transaction.trip.findFirst({
          where: { id: tripId, ownerId: userId },
          include: tripInclude,
        });
        if (!current) throw new TripNotFoundError();
        const wasCompleted =
          deriveTripLifecycle(
            formatDateOnly(current.startDate),
            formatDateOnly(current.endDate),
            current.referenceTimeZone,
          ) === 'completed';

        const startDate = input.startDate ?? formatDateOnly(current.startDate);
        const endDate = input.endDate ?? formatDateOnly(current.endDate);
        const { end, start } = normalizeTripDates(startDate, endDate);
        const itineraryDays = await transaction.itineraryDay.findMany({
          where: { tripId },
          select: {
            id: true,
            date: true,
            name: true,
            notes: true,
            updatedAt: true,
            dailyBaseTripPlaceId: true,
            stayStartMode: true,
            stayEndMode: true,
            dailyBaseDepartureTripPlaceId: true,
            _count: { select: { items: true } },
          },
        });

        // The plan is anchored to the day the trip begins: day one stays day one.
        // Re-anchoring the existing days here, before the reconciliation below,
        // turns "delete seven days and make seven more" into "the same seven days, a
        // week later" - and whatever length the trip gained or lost is then settled
        // at its end by the reconciliation, unchanged.
        //
        // Requiring both ends to move together would have been the narrower rule,
        // but it leaves a trip moved *and* lengthened in one edit matching neither
        // case, which is how "a week later, and a day longer" used to empty the
        // whole itinerary into Unscheduled. The cost of anchoring on the start is
        // that pulling the start date earlier on its own carries the plan back with
        // it and leaves the blank days at the end rather than the beginning - and
        // that only happens if both fields are edited deliberately, since choosing a
        // start date takes the end date with it.
        const offsetDays = dayOffset(formatDateOnly(current.startDate), startDate);
        const targetDates = new Map(
          itineraryDays.map((day) => {
            const currentDate = formatDateOnly(day.date);
            return [
              day.id,
              offsetDays === 0 ? currentDate : shiftDateOnly(currentDate, offsetDays),
            ] as const;
          }),
        );
        const dateChanges = getDateRangeChanges([...targetDates.values()], startDate, endDate);
        const removedDateSet = new Set(dateChanges.removedDates);
        const removedDays = itineraryDays.filter((day) =>
          removedDateSet.has(targetDates.get(day.id) as string),
        );
        const affectedItemCount = removedDays.reduce((count, day) => count + day._count.items, 0);

        const impact = removedDays.length
          ? await tripShrinkImpact(
              transaction,
              tripId,
              current.updatedAt,
              itineraryDays,
              targetDates,
              removedDays.map((day) => day.id),
              startDate,
              endDate,
            )
          : null;
        let mergedNotes = new Map<string, string>();
        if (impact && hasShrinkContent(impact)) {
          if (!input.confirmDateShrink || input.shrinkRevision !== impact.revision) {
            throw new TripDateShrinkConfirmationError(affectedItemCount, impact);
          }
          try {
            mergedNotes = reassignedDayNotes(impact, input.noteResolutions ?? []);
          } catch (error) {
            throw new TripValidationError(
              (error as Error).message as
                | 'invalid_note_resolution'
                | 'note_resolution_required'
                | 'reassigned_notes_too_long',
            );
          }
        }

        const destinations = input.destinations
          ? await Promise.all(
              input.destinations.map((destination) =>
                findOrCreateCustomPlace(
                  transaction,
                  userId,
                  destination.name,
                  resolveCountryPrimaryTimeZone(destination.name),
                ),
              ),
            )
          : current.destinations.map((destination) => destination.place);
        const startingPlace =
          input.startingLocation === undefined
            ? current.startingPlace
            : input.startingLocation?.trim()
              ? await findOrCreateCustomPlace(transaction, userId, input.startingLocation)
              : null;
        const shouldResolveTimeZone =
          input.countries !== undefined ||
          input.destinations !== undefined ||
          input.startingLocation !== undefined ||
          input.referenceTimeZone !== undefined;
        const timeZone = shouldResolveTimeZone
          ? resolveTripTimeZone({
              countries: input.countries ?? current.countries,
              destinations: destinations.map((place) => ({
                placeId: place.id,
                timeZone: resolvedPlaceTimeZone(place),
              })),
              deviceTimeZone:
                current.referenceTimeZoneSource === 'DEVICE_FALLBACK'
                  ? current.referenceTimeZone
                  : (input.deviceTimeZone ?? current.referenceTimeZone),
              explicitTimeZone: input.referenceTimeZone,
              profileHome: toProfileHomeCandidate(current.owner),
              startingLocation: toTimeZoneCandidate(startingPlace),
            })
          : {
              source: current.referenceTimeZoneSource,
              sourcePlaceId: current.referenceTimeZoneSourcePlaceId,
              timeZone: current.referenceTimeZone,
            };

        const movedFloatingInstants =
          offsetDays === 0
            ? []
            : await deriveMovedFloatingInstants(
                transaction,
                tripId,
                targetDates,
                itineraryDays
                  .filter((day) => !removedDateSet.has(targetDates.get(day.id) as string))
                  .map((day) => day.id),
                shouldResolveTimeZone ? timeZone.timeZone : null,
              );

        if (offsetDays !== 0) {
          // One day at a time, in the order that keeps every intermediate state
          // unique: a trip nudged a single day forward has its whole range overlap
          // its old one, and `@@unique([tripId, date])` is checked per row.
          const ordered = [...itineraryDays].sort((left, right) =>
            offsetDays > 0
              ? right.date.getTime() - left.date.getTime()
              : left.date.getTime() - right.date.getTime(),
          );

          for (const day of ordered) {
            await transaction.itineraryDay.update({
              data: { date: parseDateOnly(targetDates.get(day.id) as string) },
              where: { id: day.id },
            });
          }
        }

        for (const day of impact?.retainedDays ?? []) {
          const notes = mergedNotes.get(day.id);
          if (notes !== undefined && notes !== (day.notes ?? '')) {
            await transaction.itineraryDay.update({ where: { id: day.id }, data: { notes } });
          }
        }
        const removedDayIds = removedDays.map((day) => day.id);
        if (removedDayIds.length) {
          if (affectedItemCount > 0) {
            const [removedItems, unscheduledPositions] = await Promise.all([
              transaction.itineraryItem.findMany({
                where: { tripId, itineraryDayId: { in: removedDayIds } },
                select: { id: true, itineraryDay: { select: { date: true } }, position: true },
                orderBy: [{ itineraryDay: { date: 'asc' } }, { position: 'asc' }],
              }),
              transaction.itineraryItem.aggregate({
                where: { tripId, itineraryDayId: null },
                _max: { position: true },
              }),
            ]);
            const firstUnscheduledPosition = (unscheduledPositions._max.position ?? -1) + 1;

            for (const [index, item] of removedItems.entries()) {
              await transaction.itineraryItem.update({
                where: { id: item.id },
                data: {
                  itineraryDayId: null,
                  position: firstUnscheduledPosition + index,
                },
              });
            }
          }
          // Memories, tasks, and expenses outlive the day they were filed against;
          // detach before removal so a shorter trip never discards them.
          const detached = {
            data: { itineraryDayId: null },
            where: { itineraryDayId: { in: removedDayIds }, tripId },
          } as const;
          await transaction.memory.updateMany(detached);
          await transaction.task.updateMany(detached);
          await transaction.expense.updateMany(detached);
          await transaction.itineraryDay.deleteMany({
            where: { id: { in: removedDayIds }, tripId },
          });
        }

        if (dateChanges.missingDates.length) {
          await transaction.itineraryDay.createMany({
            data: dateChanges.missingDates.map((date) => ({
              date: parseDateOnly(date),
              defaultTimeZone: timeZone.timeZone,
              defaultTimeZoneSource: 'TRIP_REFERENCE',
              tripId,
            })),
          });
        }

        // Days were moved, removed or added: expenses follow their dates onto
        // today's days, so an extension or a shift never strands one off-day.
        if (offsetDays !== 0 || removedDayIds.length || dateChanges.missingDates.length)
          await relinkExpensesToDays(transaction, tripId);

        await writeMovedFloatingInstants(transaction, movedFloatingInstants);

        if (input.destinations !== undefined) {
          await transaction.tripDestination.deleteMany({ where: { tripId } });
          if (destinations.length) {
            await transaction.tripDestination.createMany({
              data: destinations.map((place, position) => {
                const destinationTimeZone = resolvedPlaceTimeZone(place);
                return {
                  placeId: place.id,
                  position,
                  timeZone: destinationTimeZone,
                  timeZoneResolvedAt: destinationTimeZone ? new Date() : null,
                  tripId,
                };
              }),
            });
          }
        }

        if (shouldResolveTimeZone) {
          // Existing day defaults that still inherit the trip reference must move
          // before a later item creation snapshots that day default. Explicit daily
          // bases and location-derived defaults intentionally remain untouched.
          await transaction.itineraryDay.updateMany({
            where: { defaultTimeZoneSource: 'TRIP_REFERENCE', tripId },
            data: {
              defaultTimeZone: timeZone.timeZone,
              defaultTimeZoneResolvedAt: new Date(),
            },
          });
        }

        const datesChanged =
          startDate !== formatDateOnly(current.startDate) ||
          endDate !== formatDateOnly(current.endDate);
        if (datesChanged) {
          for (const range of current.stayRanges) {
            const from = shiftDateOnly(formatDateOnly(range.startDate), offsetDays);
            const through = shiftDateOnly(
              stayLeaveDate({
                startDate: formatDateOnly(range.startDate),
                endDate: formatDateOnly(range.endDate),
              }),
              offsetDays,
            );
            const lastLeave = endDate;
            if (from >= endDate || through <= startDate)
              await transaction.tripStayRange.delete({ where: { id: range.id } });
            else
              await transaction.tripStayRange.update({
                where: { id: range.id },
                data: {
                  startDate: parseDateOnly(from < startDate ? startDate : from),
                  endDate: parseDateOnly(through > lastLeave ? lastLeave : through),
                },
              });
          }
        }
        await transaction.trip.update({
          where: { id: tripId },
          data: {
            ...(input.planningPreferences !== undefined
              ? { planningPreferences: input.planningPreferences ?? Prisma.DbNull }
              : {}),
            ...(input.countries !== undefined ? { countries: input.countries } : {}),
            ...(input.coverPhotoPath !== undefined ? { coverPhotoPath: input.coverPhotoPath } : {}),
            ...(input.description !== undefined
              ? { description: input.description?.trim() || null }
              : {}),
            ...(datesChanged ? { stayPlanRevision: { increment: 1 } } : {}),
            endDate: end,
            ...(input.name !== undefined ? { name: input.name.trim() } : {}),
            ...(input.partySize !== undefined ? { partySize: input.partySize } : {}),
            ...(input.planningReadiness !== undefined
              ? { planningReadiness: input.planningReadiness === 'ready' ? 'READY' : 'IN_PROGRESS' }
              : {}),
            // Saved with the rest of the edit, so a refused save publishes nothing.
            ...(input.visibility !== undefined
              ? tripVisibilityWrite(input.visibility, current.visibility)
              : {}),
            ...(shouldResolveTimeZone
              ? {
                  referenceTimeZone: timeZone.timeZone,
                  referenceTimeZoneResolvedAt: new Date(),
                  referenceTimeZoneSource: timeZone.source,
                  referenceTimeZoneSourcePlaceId: timeZone.sourcePlaceId,
                }
              : {}),
            startDate: start,
            ...(input.startingLocation !== undefined
              ? { startingPlaceId: startingPlace?.id ?? null }
              : {}),
          },
        });
        if (datesChanged || shouldResolveTimeZone) {
          const days = await transaction.itineraryDay.findMany({
            where: { tripId },
            select: { id: true },
          });
          for (const day of days) await refreshDayDefaultTimeZone(transaction, tripId, day.id);
        }
        // Only a trip that was completed can take a new slot; editing the dates
        // of an active trip never counts against the limit.
        if (datesChanged && wasCompleted)
          await assertActiveTripLimit(transaction, userId, tripId, new Date());
      },
      { isolationLevel: 'Serializable' },
    )
    .catch((error: unknown) => {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2034') {
        throw new TripDateConflictError();
      }
      throw error;
    });

  return getTrip(userId, accessToken, tripId);
}

/**
 * Turning a link on or off, kept off the general trip update.
 *
 * `updateTrip` normalizes dates, re-resolves time zones and can refuse on a
 * date shrink - none of which a share toggle should be able to trip over, and
 * none of which should be able to ride along with one. Publishing a trip is also
 * the one field on a trip that changes who can see it, so it is worth being able
 * to read every write of it in one place.
 */
export async function updateTripVisibility(
  userId: string,
  accessToken: string,
  tripId: string,
  visibility: 'private' | 'public',
) {
  const prisma = getPrismaClient();
  const existing = await prisma.trip.findFirst({
    where: { id: tripId, ownerId: userId },
    select: { id: true, visibility: true },
  });
  if (!existing) throw new TripNotFoundError();

  await prisma.trip.update({
    where: { id: tripId },
    data: tripVisibilityWrite(visibility, existing.visibility),
  });

  return getTrip(userId, accessToken, tripId);
}

/**
 * Experience Rating is the traveller's own private reflection on how the trip
 * felt, entered independently of Plan Score's computed planning-quality signal
 * and of any provider/public Place rating (PRD section 30). The overall trip
 * rating is never derived from day ratings; each is set and cleared on its own.
 */
export async function updateTripExperienceRating(
  userId: string,
  accessToken: string,
  tripId: string,
  rating: number | null,
  note: string | null | undefined,
) {
  const prisma = getPrismaClient();
  const existing = await prisma.trip.findFirst({
    where: { id: tripId, ownerId: userId },
    select: { id: true },
  });
  if (!existing) throw new TripNotFoundError();

  await prisma.trip.update({
    where: { id: tripId },
    data: {
      experienceRating: rating,
      ...(note === undefined ? {} : { experienceNote: note?.trim() || null }),
    },
  });

  return getTrip(userId, accessToken, tripId);
}

export async function deleteTrip(userId: string, _accessToken: string, tripId: string) {
  const prisma = getPrismaClient();
  const deleted = await prisma.$transaction(async (transaction) => {
    // Media registration takes this same lock, so the path inventory and
    // cascade deletion cannot straddle a concurrent attachment insert.
    const locked = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM trove.trips WHERE id = ${tripId}::uuid AND owner_id = ${userId}::uuid FOR UPDATE
    `;
    if (!locked.length) return false;
    const [trip, reservations] = await Promise.all([
      transaction.trip.findFirst({
        where: { id: tripId, ownerId: userId },
        select: {
          coverPhotoPath: true,
          memories: { select: { photos: { select: { path: true } } } },
        },
      }),
      transaction.reservation.findMany({
        where: { tripId },
        select: { attachments: { select: { path: true } } },
      }),
    ]);
    if (!trip) return false;
    const media = [
      ...(trip.coverPhotoPath ? [{ bucket: TRIP_COVERS_BUCKET, path: trip.coverPhotoPath }] : []),
      ...trip.memories.flatMap((memory) =>
        memory.photos.map((photo) => ({ bucket: MEMORY_PHOTOS_BUCKET, path: photo.path })),
      ),
      ...reservations.flatMap((reservation) =>
        reservation.attachments.map((attachment) => ({
          bucket: RESERVATION_DOCUMENTS_BUCKET,
          path: attachment.path,
        })),
      ),
    ];
    if (media.length) {
      await transaction.tripMediaCleanup.createMany({
        data: media.map((entry) => ({ ...entry, ownerId: userId, tripId })),
        skipDuplicates: true,
      });
    }
    await transaction.trip.delete({ where: { id: tripId } });
    return media.length > 0;
  });
  if (deleted) await attemptNewTripMediaCleanup(tripId);
}
