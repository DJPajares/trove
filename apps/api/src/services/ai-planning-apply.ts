import { draftDayStay } from '@trove/types';
import { markTripPlacesAsStay } from './place-category-signals.js';
import { derivedPlanInstant } from './itinerary-local-timing.js';
import { groupAppliedStays } from './stay-plan-rules.js';
import { getPrismaClient, Prisma } from '@trove/db';
import { planningPreferencesFromAi } from '@trove/types';
import type { AiPlannerDraft, AiPlannerDraftItem, AiPlannerDraftPlace } from '@trove/types';

import { referencedDraftPlaceIds } from './ai-planning-draft-places.js';
import {
  appliedDraftScoreInputsMatch,
  draftLegMode,
  draftPlanScoreInputRevision,
  remapDraftPlanScore,
} from './ai-planning-plan-score.js';
import { originalPlanScoreTime } from './plan-score-freshness.js';
import { PLAN_SCORE_TRIP_INCLUDE, readPlanScoreInputs } from './plan-score.js';
import { parseLocalTime } from './itinerary-rules.js';
import {
  AiPlanningSessionError,
  loadAiPlanningSessionForApplyInTransaction,
} from './ai-planning-sessions.js';
import { AI_PLANNING_PRIVATE_CONTENT_SCRUB } from './ai-planning-retention.js';
import { recordAiPlanningApplyCompleted } from './ai-planning-telemetry.js';
import {
  enumerateDateRange,
  isValidIanaTimeZone,
  parseDateOnly,
  resolveCountryPrimaryTimeZone,
  resolveTripTimeZone,
} from './trip-rules.js';
import { normalizeReviewedCountries } from './ai-planning-countries.js';
import { resolvedPlaceTimeZone } from './place-data.js';
import { assertActiveTripLimit, PlanLimitError } from './plan-limits.js';

type ApplyPrisma = ReturnType<typeof getPrismaClient>;

type ApplyOptions = {
  now?: () => Date;
  prisma?: ApplyPrisma;
};

type AppliedPlace = {
  id: string;
  /** The draft's own place name, retained when materializing a destination. */
  name: string;
  timeZone: string | null;
};

const priorityRank = { interested: 2, maybe: 1, must_go: 3 } as const;

function mapPriority(value: AiPlannerDraftItem['priority']) {
  const values = {
    interested: 'INTERESTED',
    maybe: 'MAYBE',
    must_go: 'MUST_GO',
  } as const;
  return value ? values[value] : null;
}

function mapDayPart(item: AiPlannerDraftItem) {
  if (item.schedule.kind !== 'day_part') return null;
  const values = {
    afternoon: 'AFTERNOON',
    anytime: 'ANYTIME',
    evening: 'EVENING',
    morning: 'MORNING',
  } as const;
  return values[item.schedule.dayPart];
}

function strongestPriority(items: readonly AiPlannerDraftItem[]) {
  const priority = items
    .map((item) => item.priority)
    .filter((value): value is NonNullable<AiPlannerDraftItem['priority']> => value !== null)
    .toSorted((left, right) => priorityRank[right] - priorityRank[left])[0];
  return mapPriority(priority ?? null);
}

/** Apply materializes everything the draft references, scheduled or not. */
function referencedPlaceIds(draft: AiPlannerDraft) {
  return referencedDraftPlaceIds(draft, { includeDestinations: true, includeUnscheduled: true });
}

function tripPlaceReferenceIds(draft: AiPlannerDraft) {
  return referencedDraftPlaceIds(draft, { includeUnscheduled: true });
}

function placeTimeZone(input: {
  place: {
    customTimeZone: string | null;
    kind: 'CUSTOM' | 'PROVIDER';
    providerRefs: Array<{
      cachedAt: Date | null;
      cachedLatitude: { toNumber(): number } | null;
      cachedLongitude: { toNumber(): number } | null;
      externalPlaceId: string;
      provider: 'GOOGLE';
    }>;
  };
  draftPlace: AiPlannerDraftPlace;
  providerAddress: string | null;
}) {
  return (
    resolvedPlaceTimeZone(input.place) ??
    resolveCountryPrimaryTimeZone(input.providerAddress ?? '') ??
    resolveCountryPrimaryTimeZone(input.draftPlace.name)
  );
}

async function materializePlaces(
  transaction: Prisma.TransactionClient,
  ownerId: string,
  draft: AiPlannerDraft,
) {
  const draftPlaces = new Map(draft.places.map((place) => [place.id, place]));
  const referencedIds = referencedPlaceIds(draft);
  const verified = [...referencedIds]
    .map((id) => draftPlaces.get(id))
    .filter(
      (place): place is Extract<AiPlannerDraftPlace, { resolution: 'verified' }> =>
        place?.resolution === 'verified',
    );
  const storedVerified = await transaction.place.findMany({
    where: { id: { in: [...new Set(verified.map((place) => place.placeId))] } },
    select: {
      customTimeZone: true,
      id: true,
      kind: true,
      ownerId: true,
      providerAddress: true,
      providerRefs: true,
    },
  });
  const storedById = new Map(storedVerified.map((place) => [place.id, place]));
  if (storedById.size !== new Set(verified.map((place) => place.placeId)).size) {
    throw new AiPlanningSessionError('draft_invalid', 409);
  }

  const places = new Map<string, AppliedPlace>();
  for (const refId of referencedIds) {
    const draftPlace = draftPlaces.get(refId);
    if (!draftPlace) throw new AiPlanningSessionError('draft_invalid', 409);

    if (draftPlace.resolution === 'verified') {
      const stored = storedById.get(draftPlace.placeId);
      if (!stored || stored.kind !== 'PROVIDER' || stored.ownerId !== null) {
        throw new AiPlanningSessionError('draft_invalid', 409);
      }
      places.set(refId, {
        id: stored.id,
        name: draftPlace.name,
        timeZone: placeTimeZone({
          place: stored,
          draftPlace,
          providerAddress: stored.providerAddress,
        }),
      });
      continue;
    }

    const timeZone = resolveCountryPrimaryTimeZone(draftPlace.name);
    const created = await transaction.place.create({
      data: {
        customName: draftPlace.name.trim(),
        customNote: draftPlace.note?.trim() || null,
        customTimeZone: timeZone,
        kind: 'CUSTOM',
        ownerId,
      },
      select: { id: true },
    });
    places.set(refId, { id: created.id, name: draftPlace.name, timeZone });
  }

  return places;
}

function requirePlace(places: Map<string, AppliedPlace>, referenceId: string) {
  const place = places.get(referenceId);
  if (!place) throw new AiPlanningSessionError('draft_invalid', 409);
  return place;
}

function itemTimeZone(
  item: AiPlannerDraftItem,
  places: Map<string, AppliedPlace>,
  fallback: string,
) {
  if (!item.placeRefId) return { source: 'DAY_DEFAULT' as const, timeZone: fallback };
  const place = requirePlace(places, item.placeRefId);
  return place.timeZone
    ? { source: 'PLACE' as const, timeZone: place.timeZone }
    : { source: 'DAY_DEFAULT' as const, timeZone: fallback };
}

function itemData(input: {
  dayDate: string | null;
  dayTimeZone: string;
  item: AiPlannerDraftItem;
  now: Date;
  places: Map<string, AppliedPlace>;
  position: number;
  tripId: string;
  tripPlaceIds: Map<string, string>;
}) {
  const { item } = input;
  const timeZone = itemTimeZone(item, input.places, input.dayTimeZone);
  // `itinerary_items_local_time_context` requires the local time, instant and
  // semantics to be set together or not at all, and an unscheduled item has no
  // date to resolve an instant against. A hard time commitment never reaches
  // here unscheduled: `hard_constraint_unscheduled` rejects that draft first.
  const exactTime =
    item.schedule.kind === 'exact' && input.dayDate ? item.schedule.localTime : null;
  try {
    return {
      blockType: item.blockType,
      customLabel: item.label.trim(),
      dayPart: mapDayPart(item),
      durationMinutes: item.durationMinutes,
      durationProvenance:
        item.durationProvenance === 'ai_estimated'
          ? ('AI_ESTIMATED' as const)
          : ('USER_OWNED' as const),
      localStartTime: exactTime ? parseLocalTime(exactTime) : null,
      notes: item.notes?.trim() || null,
      position: input.position,
      priority: mapPriority(item.priority),
      startInstant:
        exactTime && input.dayDate
          ? derivedPlanInstant(input.dayDate, exactTime, timeZone.timeZone)
          : null,
      timeSemantics: exactTime ? ('FLOATING_LOCAL' as const) : null,
      timeProvenance: exactTime
        ? item.schedule.kind === 'exact' && item.schedule.source === 'model'
          ? ('AI_ESTIMATED' as const)
          : ('USER_OWNED' as const)
        : null,
      timeZone: timeZone.timeZone,
      timeZoneResolvedAt: input.now,
      timeZoneSource: timeZone.source,
      travelModeToNext: draftLegMode(item.travelModeToNext),
      tripId: input.tripId,
      tripPlaceId: item.placeRefId ? (input.tripPlaceIds.get(item.placeRefId) ?? null) : null,
    };
  } catch {
    throw new AiPlanningSessionError('draft_invalid', 409);
  }
}

export async function applyAiPlanningSession(
  ownerId: string,
  sessionId: string,
  expectedRevision: number,
  deviceTimeZone = 'UTC',
  options: ApplyOptions = {},
) {
  const prisma = options.prisma ?? getPrismaClient();
  const now = options.now?.() ?? new Date();

  if (!isValidIanaTimeZone(deviceTimeZone)) {
    recordAiPlanningApplyCompleted('rejected', 'invalid_time_zone', now);
    throw new AiPlanningSessionError('invalid_time_zone', 400);
  }

  const runApply = async (transaction: Prisma.TransactionClient) => {
    const loaded = await loadAiPlanningSessionForApplyInTransaction(
      transaction,
      ownerId,
      sessionId,
      expectedRevision,
      now,
    );
    if (typeof loaded === 'symbol') return { kind: 'expired' as const };
    if (loaded.kind === 'applied') {
      return { kind: 'replayed' as const, tripId: loaded.tripId };
    }

    const { draft } = loaded;
    if (!loaded.countriesReviewed) {
      throw new AiPlanningSessionError('countries_not_reviewed', 409);
    }
    const countries = normalizeReviewedCountries(loaded.reviewedCountries);
    if (!countries) throw new AiPlanningSessionError('invalid_countries', 400);
    // Warnings inform the review; none of them stands between the traveller
    // and their trip. The harness has already settled every timing conflict.

    const profile = await transaction.profile.findUniqueOrThrow({
      where: { id: ownerId },
    });
    const places = await materializePlaces(transaction, ownerId, draft);
    const destinations = draft.trip.destinations.map((destination) => ({
      ...requirePlace(places, destination.placeRefId),
      referenceId: destination.placeRefId,
    }));
    if (new Set(destinations.map((place) => place.id)).size !== destinations.length) {
      throw new AiPlanningSessionError('draft_invalid', 409);
    }
    const tripTimeZone = resolveTripTimeZone({
      countries,
      destinations: destinations.map((place) => ({ placeId: place.id, timeZone: place.timeZone })),
      deviceTimeZone,
      profileHome: profile.homeTimeZone ? { placeId: null, timeZone: profile.homeTimeZone } : null,
      startingLocation: null,
    });
    const trip = await transaction.trip.create({
      data: {
        countries,
        planningPreferences: planningPreferencesFromAi(
          draft.normalizedRequest,
          draft.trip.paceSource === 'user',
          draft.assumptions.some((assumption) => assumption.code === 'interest_inferred'),
        ),
        creatorId: ownerId,
        // The traveller's own words win; the model's are the floor, so a trip
        // never lands blank just because nobody typed in the review field.
        description: loaded.tripDescription ?? draft.trip.description,
        endDate: parseDateOnly(draft.trip.endDate),
        // The traveller's own title wins; the model's is the floor, so a trip
        // never applies with an empty or unset name just because nobody typed
        // one in.
        name: (loaded.tripName ?? draft.trip.name).trim(),
        ownerId,
        partySize: draft.trip.partySize,
        planningReadiness: 'IN_PROGRESS',
        referenceTimeZone: tripTimeZone.timeZone,
        referenceTimeZoneSource: tripTimeZone.source,
        referenceTimeZoneSourcePlaceId: tripTimeZone.sourcePlaceId,
        startDate: parseDateOnly(draft.trip.startDate),
      },
      select: { id: true },
    });

    if (destinations.length) {
      await transaction.tripDestination.createMany({
        data: destinations.map((place, position) => ({
          placeId: place.id,
          position,
          timeZone: place.timeZone,
          timeZoneResolvedAt: place.timeZone ? now : null,
          tripId: trip.id,
        })),
      });
    }

    const allItems = [...draft.days.flatMap((day) => day.items), ...draft.unscheduledItems];
    const tripPlaceIds = new Map<string, string>();
    const tripPlaceIdsByPlace = new Map<string, string>();
    for (const referenceId of tripPlaceReferenceIds(draft)) {
      const place = requirePlace(places, referenceId);
      const existingId = tripPlaceIdsByPlace.get(place.id);
      if (existingId) {
        tripPlaceIds.set(referenceId, existingId);
        continue;
      }
      const created = await transaction.tripPlace.create({
        data: {
          placeId: place.id,
          priority: strongestPriority(
            allItems.filter(
              (item) => item.placeRefId && requirePlace(places, item.placeRefId).id === place.id,
            ),
          ),
          tripId: trip.id,
        },
        select: { id: true },
      });
      tripPlaceIdsByPlace.set(place.id, created.id);
      tripPlaceIds.set(referenceId, created.id);
    }

    // The draft's score is keyed on draft identifiers; collect what each became
    // so it can be rewritten rather than recomputed.
    const dayIdByDate = new Map<string, string>();
    const itemIdByDraftId = new Map<string, string>();

    const mainStay = draft.stays?.find((stay) => stay.isMain);
    const stayPlan = groupAppliedStays(
      draft.days.map((day) => ({
        date: day.date,
        start: day.dailyBasePlaceRefId ? (tripPlaceIds.get(day.dailyBasePlaceRefId) ?? null) : null,
        end: draftDayStay(day).end ? (tripPlaceIds.get(draftDayStay(day).end!) ?? null) : null,
      })),
      mainStay
        ? mainStay.arriveDate
          ? (tripPlaceIds.get(mainStay.placeRefId) ?? null)
          : null
        : undefined,
    );
    await transaction.trip.update({
      where: { id: trip.id },
      data: { defaultStayTripPlaceId: stayPlan.defaultTripPlaceId },
    });
    if (stayPlan.ranges.length)
      await transaction.tripStayRange.createMany({
        data: stayPlan.ranges.map((range) => ({
          tripId: trip.id,
          tripPlaceId: range.tripPlaceId,
          startDate: parseDateOnly(range.startDate),
          endDate: parseDateOnly(range.endDate),
        })),
      });
    // Where the plan sleeps is a stay, whatever the provider calls it.
    await markTripPlacesAsStay(
      trip.id,
      [
        stayPlan.defaultTripPlaceId,
        ...stayPlan.ranges.map((range) => range.tripPlaceId),
        ...(draft.stays ?? []).map((stay) => tripPlaceIds.get(stay.placeRefId) ?? null),
      ],
      transaction,
    );
    const draftDays = new Map(draft.days.map((day) => [day.date, day]));
    for (const date of enumerateDateRange(draft.trip.startDate, draft.trip.endDate)) {
      const day = draftDays.get(date);
      if (!day) throw new AiPlanningSessionError('draft_invalid', 409);
      const dailyBase = day.dailyBasePlaceRefId
        ? requirePlace(places, day.dailyBasePlaceRefId)
        : null;
      const firstLocatedItem = day.items.find(
        (item) => item.placeRefId && requirePlace(places, item.placeRefId).timeZone,
      );
      const firstItemPlace = firstLocatedItem?.placeRefId
        ? requirePlace(places, firstLocatedItem.placeRefId)
        : null;
      const defaultTimeZone =
        dailyBase?.timeZone ?? firstItemPlace?.timeZone ?? tripTimeZone.timeZone;
      const defaultSource = dailyBase?.timeZone
        ? stayPlan.overrides.get(date)?.stayStartMode === 'INHERIT'
          ? ('STAY_PLAN' as const)
          : ('EXPLICIT_DAILY_BASE' as const)
        : firstItemPlace?.timeZone
          ? ('FIRST_LOCATED_ITEM' as const)
          : ('TRIP_REFERENCE' as const);
      // `itinerary_days_time_zone_source_context` requires FIRST_LOCATED_ITEM to
      // carry its source item id in the same statement, and that id does not
      // exist until the item rows below are written. Insert under a source the
      // constraint accepts, then promote both columns together once it does.
      // `defaultTimeZone` is already final here, so only the provenance label is
      // deferred.
      const insertedSource =
        defaultSource === 'FIRST_LOCATED_ITEM' ? ('TRIP_REFERENCE' as const) : defaultSource;
      const created = await transaction.itineraryDay.create({
        data: {
          ...stayPlan.overrides.get(date)!,
          date: parseDateOnly(date),
          name: day.name ?? null,
          routeStartTravelMode: draftLegMode(day.routeStartTravelMode),
          defaultTimeZone,
          defaultTimeZoneResolvedAt: now,
          defaultTimeZoneSource: insertedSource,
          defaultTimeZoneSourceTripPlaceId:
            (defaultSource === 'EXPLICIT_DAILY_BASE' || defaultSource === 'STAY_PLAN') &&
            day.dailyBasePlaceRefId
              ? (tripPlaceIds.get(day.dailyBasePlaceRefId) ?? null)
              : null,
          tripId: trip.id,
        },
        select: { id: true },
      });
      dayIdByDate.set(date, created.id);
      for (const [position, item] of day.items.entries()) {
        const createdItem = await transaction.itineraryItem.create({
          data: {
            ...itemData({
              dayDate: date,
              dayTimeZone: defaultTimeZone,
              item,
              now,
              places,
              position,
              tripId: trip.id,
              tripPlaceIds,
            }),
            itineraryDayId: created.id,
          },
          select: { id: true },
        });
        itemIdByDraftId.set(item.id, createdItem.id);
        if (defaultSource === 'FIRST_LOCATED_ITEM' && item.id === firstLocatedItem?.id) {
          await transaction.itineraryDay.update({
            where: { id: created.id },
            data: {
              defaultTimeZoneSource: defaultSource,
              defaultTimeZoneSourceItemId: createdItem.id,
            },
          });
        }
      }
    }

    for (const [position, item] of draft.unscheduledItems.entries()) {
      await transaction.itineraryItem.create({
        data: itemData({
          dayDate: null,
          dayTimeZone: tripTimeZone.timeZone,
          item,
          now,
          places,
          position,
          tripId: trip.id,
          tripPlaceIds,
        }),
      });
    }

    // The run already paid for the evidence behind this score, so carry it onto
    // the trip rather than letting the first page view buy it a second time. The
    // revision is read back off the rows just written, through the same reading
    // the scorer uses, so a stored score is only ever served for the trip it was
    // actually computed from.
    const score = loaded.planScore;
    const scoreTime =
      score?.evidenceAsOf !== undefined &&
      score?.sourceInputRevision === draftPlanScoreInputRevision(draft)
        ? originalPlanScoreTime(score, now)
        : null;
    if (score && scoreTime) {
      const rows = await transaction.trip.findFirstOrThrow({
        where: { id: trip.id },
        include: PLAN_SCORE_TRIP_INCLUDE,
      });
      const identity = { dayIdByDate, itemIdByDraftId, tripPlaceIdByPlaceRefId: tripPlaceIds };
      if (appliedDraftScoreInputsMatch(draft, rows, identity, now))
        await transaction.trip.update({
          where: { id: trip.id },
          data: {
            planScore: remapDraftPlanScore(score, identity) as unknown as Prisma.InputJsonValue,
            planScoreComputedAt: scoreTime,
            planScoreRevision: readPlanScoreInputs(rows, now).revision,
          },
        });
    }

    const applied = await transaction.aiPlanningSession.updateMany({
      where: {
        appliedTripId: null,
        draftRevision: expectedRevision,
        id: sessionId,
        ownerId,
        status: 'REVIEWING',
      },
      data: {
        appliedTripId: trip.id,
        ...AI_PLANNING_PRIVATE_CONTENT_SCRUB,
        stage: 'COMPLETE',
        status: 'APPLIED',
      },
    });
    if (applied.count !== 1) throw new AiPlanningSessionError('draft_conflict', 409);

    // The session load already holds the owner lock that serializes additions.
    await assertActiveTripLimit(transaction, ownerId, trip.id, now);
    return { kind: 'applied' as const, tripId: trip.id };
  };

  let outcome: Awaited<ReturnType<typeof runApply>>;
  try {
    outcome = await prisma.$transaction(runApply);
  } catch (error) {
    if (error instanceof AiPlanningSessionError || error instanceof PlanLimitError) {
      recordAiPlanningApplyCompleted('rejected', error.code, now);
    }
    throw error;
  }

  if (outcome.kind === 'expired') {
    recordAiPlanningApplyCompleted('rejected', 'session_expired', now);
    throw new AiPlanningSessionError('session_expired', 410);
  }

  recordAiPlanningApplyCompleted(outcome.kind, null, now);
  return { tripId: outcome.tripId };
}
