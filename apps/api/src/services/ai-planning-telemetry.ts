import type { AiPlannerDraft } from '@trove/types';

import type { AiPlannerRepairCode } from './ai-planner-repair-log.js';
import type { AiPlanningSessionErrorCode } from './ai-planning-sessions.js';
import type { PlanLimitError } from './plan-limits.js';

/**
 * Operational telemetry for the planner itself, kept separate from the gateway's
 * model-usage events in `ai-generation-telemetry.ts`.
 *
 * Every field here is a count or a member of a closed vocabulary. There is
 * deliberately nowhere to put a prompt, a place name, a label, a note, a
 * provider body, or a user identifier: a dashboard needs to know that four
 * places fell back to Custom, not which four. Warning codes are mapped through
 * a known list so a code introduced later degrades to `other` rather than
 * widening the surface without anyone noticing.
 */
export const AI_PLANNING_TELEMETRY_WARNING_CODES = [
  'arrival_time_unknown',
  'arrives_after_fixed_start',
  'balanced_pace_limit',
  'opening_hours_not_checked',
  'opening_hours_unavailable',
  'other',
  'outside_opening_hours',
  'overlapping_commitments',
  'place_ambiguous',
  'place_unresolved',
  'provider_cap_reached',
  'provider_time_allowance_exhausted',
  'provider_unavailable',
  'real_place_item_cap_reached',
  'route_not_checked',
  'route_not_found',
  'schedule_adjusted',
  'schedule_conflict',
  'tight_transition',
  'work_block_conflict',
] as const;

export type AiPlanningTelemetryWarningCode = (typeof AI_PLANNING_TELEMETRY_WARNING_CODES)[number];

export type AiPlanningDispatchRejectionCode =
  | 'ai_budget_disabled'
  | 'ai_disabled'
  | 'configuration_invalid'
  | 'configuration_missing'
  | 'quota_exceeded'
  | 'rate_limited'
  | 'itinerary_day_limit_exceeded';

/**
 * Apply rejections reuse the session error union rather than a parallel list, so
 * a new failure mode cannot quietly stop being reported, plus the plan limit
 * Apply can meet (PRD 42.2). The union is closed and every member is a bare
 * code, which is what keeps this content-free.
 */
export type AiPlanningApplyOutcomeCode = AiPlanningSessionErrorCode | PlanLimitError['code'];

export type AiPlanningDraftSummary = {
  customPlaces: number;
  days: number;
  items: number;
  materialWarnings: number;
  realPlaceItems: number;
  unscheduledItems: number;
  unverifiedPlaces: number;
  verifiedPlaces: number;
  warningCounts: Partial<Record<AiPlanningTelemetryWarningCode, number>>;
};

export type AiPlanningTelemetryEvent =
  | {
      kind: 'place_reconciliation';
      occurredAt: string;
      firstPassMatches: number;
      recoveredMatches: number;
      ambiguous: number;
      unresolved: number;
      skippedRetries: number;
    }
  | ({ kind: 'draft_assembled'; occurredAt: string } & AiPlanningDraftSummary)
  | {
      coveredDays: number;
      expectedDays: number;
      kind: 'proposal_coverage';
      occurredAt: string;
      sparse: boolean;
    }
  | {
      code: AiPlanningApplyOutcomeCode | null;
      kind: 'apply_completed';
      occurredAt: string;
      outcome: 'applied' | 'rejected' | 'replayed';
    }
  | { code: AiPlanningDispatchRejectionCode; kind: 'dispatch_rejected'; occurredAt: string }
  | {
      kind: 'proposal_repaired';
      occurredAt: string;
      repairs: Partial<Record<AiPlannerRepairCode, number>>;
    };

export type AiPlanningTelemetrySink = (event: AiPlanningTelemetryEvent) => void;

let sink: AiPlanningTelemetrySink | null = null;

export function setAiPlanningTelemetrySink(next: AiPlanningTelemetrySink | null) {
  sink = next;
}

export function recordAiPlanningTelemetry(event: AiPlanningTelemetryEvent) {
  sink?.(event);
}

function telemetryWarningCode(code: string): AiPlanningTelemetryWarningCode {
  return (AI_PLANNING_TELEMETRY_WARNING_CODES as readonly string[]).includes(code) &&
    code !== 'other'
    ? (code as AiPlanningTelemetryWarningCode)
    : 'other';
}

/**
 * Reduces a reviewed draft to the counts a dashboard needs: how much was
 * planned, how much of it Google could actually identify, and how loudly the
 * deterministic rules had to complain.
 */
export function summarizeAiPlanningDraft(draft: AiPlannerDraft): AiPlanningDraftSummary {
  const warningCounts: Partial<Record<AiPlanningTelemetryWarningCode, number>> = {};
  for (const warning of draft.warnings) {
    const code = telemetryWarningCode(warning.code);
    warningCounts[code] = (warningCounts[code] ?? 0) + 1;
  }

  const verifiedPlaceIds = new Set(
    draft.places.filter((place) => place.resolution === 'verified').map((place) => place.id),
  );
  const scheduledItems = draft.days.flatMap((day) => day.items);

  return {
    customPlaces: draft.places.length - verifiedPlaceIds.size,
    days: draft.days.length,
    items: scheduledItems.length,
    materialWarnings: draft.warnings.filter((warning) => warning.material).length,
    realPlaceItems: scheduledItems.filter(
      (item) => item.placeRefId !== null && verifiedPlaceIds.has(item.placeRefId),
    ).length,
    unscheduledItems: draft.unscheduledItems.length,
    unverifiedPlaces: draft.places.filter(
      (place) => place.resolution === 'custom' && place.verification === 'unverified',
    ).length,
    verifiedPlaces: verifiedPlaceIds.size,
    warningCounts,
  };
}

export function recordAiPlanningDraftAssembled(draft: AiPlannerDraft, occurredAt: Date) {
  recordAiPlanningTelemetry({
    ...summarizeAiPlanningDraft(draft),
    kind: 'draft_assembled',
    occurredAt: occurredAt.toISOString(),
  });
}

export function recordAiPlanningProposalCoverage(
  coveredDays: number,
  expectedDays: number,
  sparse: boolean,
  occurredAt: Date,
) {
  recordAiPlanningTelemetry({
    coveredDays,
    expectedDays,
    kind: 'proposal_coverage',
    occurredAt: occurredAt.toISOString(),
    sparse,
  });
}

/** How much the harness had to fix in a model's answer, as counts per repair. */
export function recordAiPlanningProposalRepaired(
  repairs: Partial<Record<AiPlannerRepairCode, number>>,
  occurredAt: Date,
) {
  if (!Object.keys(repairs).length) return;
  recordAiPlanningTelemetry({
    kind: 'proposal_repaired',
    occurredAt: occurredAt.toISOString(),
    repairs: { ...repairs },
  });
}

export function recordAiPlanningDispatchRejected(
  code: AiPlanningDispatchRejectionCode,
  occurredAt: Date,
) {
  recordAiPlanningTelemetry({
    code,
    kind: 'dispatch_rejected',
    occurredAt: occurredAt.toISOString(),
  });
}

export function recordAiPlanningApplyCompleted(
  outcome: 'applied' | 'rejected' | 'replayed',
  code: AiPlanningApplyOutcomeCode | null,
  occurredAt: Date,
) {
  recordAiPlanningTelemetry({
    code,
    kind: 'apply_completed',
    occurredAt: occurredAt.toISOString(),
    outcome,
  });
}
