import { useQuery } from '@tanstack/react-query';
import type { AccountPlanSnapshot } from '@trove/types';

import { authenticatedFetch } from '@/lib/auth/transport';
import { queryKeys } from '@/lib/query/keys';
import { getBrowserSession } from '@/lib/supabase/client';

export type { AccountPlanSnapshot };

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export async function fetchAccountPlan(signal?: AbortSignal) {
  const session = await getBrowserSession();
  if (!session) throw new Error('not_authenticated');
  const response = await authenticatedFetch(`${apiUrl}/profile/me/plan`, {
    headers: { Authorization: `Bearer ${session.access_token}` },
    signal,
  });
  if (!response.ok) throw new Error(`plan_request_failed_${response.status}`);
  return ((await response.json()) as { plan: AccountPlanSnapshot }).plan;
}

/**
 * The signed-in account's plan (PRD 42). Never persisted: offline, or before it
 * loads, the plan is unknown and nothing is locked, so a traveller is never cut
 * off from a feature by a missing answer.
 */
export function useAccountPlan(enabled = true) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => fetchAccountPlan(signal),
    queryKey: queryKeys.accountPlan(),
    // Trip counts change on other screens; each view asks afresh.
    refetchOnMount: true,
    retry: false,
    staleTime: 0,
  });
}

/** Whether a Plus feature should show its locked state. Unknown plans never lock. */
export function isPlusLocked(plan: AccountPlanSnapshot | null | undefined) {
  return Boolean(plan?.limitsEnabled && !plan.premium);
}

/** Whether another active trip would be refused. Unknown plans never refuse. */
export function isAtTripLimit(plan: AccountPlanSnapshot | null | undefined) {
  const max = plan?.trips.maxActive;
  return max !== null && max !== undefined && plan!.trips.active >= max;
}
