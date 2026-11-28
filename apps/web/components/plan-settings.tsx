'use client';

import { useLocale, useTranslations } from 'next-intl';

import { EditorialSection } from '@/components/editorial-section';
import { Card } from '@/components/ui/card';
import { Meter } from '@/components/ui/meter';
import { Skeleton } from '@/components/ui/skeleton';
import * as Icons from '@/lib/icons';
import { type AccountPlanSnapshot, useAccountPlan } from '@/lib/plan/api';

function Usage({
  label,
  max,
  value,
  valueText,
}: Readonly<{ label: string; max: number; value: number; valueText: string }>) {
  return (
    <Meter.Root
      className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5"
      getAriaValueText={() => valueText}
      max={Math.max(max, 1)}
      value={Math.min(value, Math.max(max, 1))}
    >
      <Meter.Label className="text-sm font-medium text-foreground">{label}</Meter.Label>
      <span className="text-sm text-muted-foreground tabular-nums">{valueText}</span>
      <Meter.Track className="col-span-2 h-1.5 overflow-hidden rounded-full bg-border-subtle">
        <Meter.Indicator className="rounded-full bg-brand" />
      </Meter.Track>
    </Meter.Root>
  );
}

function PlanDetails({ plan }: Readonly<{ plan: AccountPlanSnapshot }>) {
  const t = useTranslations('plan');
  const locale = useLocale();
  const credits = plan.aiPlanner;
  const renewal = credits.nextRenewalAt
    ? t('credits.renews', {
        date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).format(
          new Date(credits.nextRenewalAt),
        ),
      })
    : t('credits.lifetime');
  const { active, maxActive } = plan.trips;

  return (
    <div className="mt-6 space-y-5">
      <p className="text-sm text-muted-foreground">
        {t('current', { plan: t(`names.${plan.plan}`) })}
      </p>

      <div className="space-y-5 border-y border-border py-4">
        <div className="space-y-1.5">
          <Usage
            label={t('credits.label')}
            max={credits.allowance}
            value={credits.availableCredits}
            valueText={t('credits.value', {
              available: credits.availableCredits,
              allowance: credits.allowance,
            })}
          />
          <p className="text-xs leading-5 text-text-subtle">{renewal}</p>
        </div>
        {maxActive === null ? (
          <p className="flex items-baseline justify-between gap-4 text-sm">
            <span className="font-medium text-foreground">{t('trips.label')}</span>
            <span className="text-muted-foreground tabular-nums">
              {t('trips.unlimited', { active })}
            </span>
          </p>
        ) : (
          <div className="space-y-1.5">
            <Usage
              label={t('trips.label')}
              max={maxActive}
              value={active}
              valueText={t('trips.value', { active, max: maxActive })}
            />
            <p className="text-xs leading-5 text-text-subtle">{t('trips.note')}</p>
          </div>
        )}
      </div>

      {plan.limitsEnabled && !plan.premium ? (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">{t('plus.title')}</p>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-muted-foreground">
            <li>{t('plus.credits')}</li>
            <li>{t('plus.days')}</li>
            <li>{t('plus.trips')}</li>
            <li>{t('plus.features')}</li>
          </ul>
          <p className="text-xs leading-5 text-text-subtle">{t('plus.soon')}</p>
        </div>
      ) : null}
      {!plan.limitsEnabled ? (
        <p className="text-xs leading-5 text-text-subtle">{t('everything')}</p>
      ) : null}
    </div>
  );
}

/** Settings → Plan (PRD 33, 42): the plan, its credits and trips. No purchase yet. */
export function PlanSettings() {
  const t = useTranslations('plan');
  const query = useAccountPlan();

  return (
    <Card
      className="scroll-mt-[calc(var(--safe-top)+var(--header-height)+1rem)] gap-0 py-0"
      id="plan"
    >
      <EditorialSection
        className="p-5 sm:p-6"
        description={t('description')}
        headingId="plan-heading"
        icon={<Icons.Plan aria-hidden="true" />}
        title={t('title')}
      >
        {query.data ? (
          <PlanDetails plan={query.data} />
        ) : query.isError ? (
          <p className="mt-6 text-sm text-muted-foreground" role="status">
            {t('unavailable')}
          </p>
        ) : (
          <div className="mt-6 space-y-3" role="status" aria-label={t('loading')}>
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}
      </EditorialSection>
    </Card>
  );
}
