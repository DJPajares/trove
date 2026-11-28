'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import * as Icons from '@/lib/icons';
import { cn } from '@/lib/utils';

/**
 * Where a Plus feature would be on Free (PRD 42.2): says what Plus adds here,
 * calmly, and never stands in for content the traveller already has. There is
 * no purchase yet, so it points to the plan in Settings rather than a checkout.
 */
export function PlanLockedNote({
  children,
  className,
  link = true,
}: Readonly<{
  children: ReactNode;
  className?: string;
  /** Off inside a form, where leaving the page would lose unsaved edits. */
  link?: boolean;
}>) {
  const t = useTranslations('plan.locked');
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-[var(--radius-lg)] bg-surface-tint px-3 py-2.5 text-sm leading-6',
        className,
      )}
    >
      <Icons.Plan aria-hidden="true" className="mt-1 size-4 shrink-0 text-brand" />
      <p className="text-muted-foreground">
        {children}
        {link ? ' ' : null}
        {link ? (
          <Link
            className="font-medium text-brand underline-offset-4 hover:underline"
            href="/settings#plan"
          >
            {t('link')}
          </Link>
        ) : null}
      </p>
    </div>
  );
}
