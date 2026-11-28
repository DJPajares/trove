'use client';

import type { User } from '@supabase/supabase-js';
import { LogIn, LogOut, Settings, Signpost, UserPlus, UserRound } from 'lucide-react';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { usePreferences } from '@/components/preferences-provider';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useSignOut } from '@/lib/auth/use-sign-out';
import * as Icons from '@/lib/icons';
import { useAccountPlan } from '@/lib/plan/api';
import { floatingActionTriggerClass } from '@/lib/shell/floating-actions';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

function getDisplayName(
  user: User | null,
  profileName: string | null | undefined,
  fallback: string,
) {
  if (!user) return fallback;

  if (profileName?.trim()) return profileName.trim();

  const metadataName = user.user_metadata?.display_name;
  if (typeof metadataName === 'string' && metadataName.trim()) {
    return metadataName.trim();
  }

  return user.email ?? fallback;
}

type AccountMenuProps = {
  onNavigate?: () => void;
  triggerVariant?: 'floating' | 'icon';
};

export function AccountMenu({
  onNavigate,
  triggerVariant = 'icon',
}: Readonly<AccountMenuProps> = {}) {
  const t = useTranslations('account');
  // The plan is read when the menu opens, not on every page the header is on.
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const { profile } = usePreferences();
  const floating = triggerVariant === 'floating';
  const avatarUrl = profile?.avatarUrl ?? null;
  const [user, setUser] = useState<User | null>(null);
  const [isReady, setIsReady] = useState(false);
  const {
    hasSignOutError,
    isSigningOut,
    requestSignOut,
    setShowUnsyncedWarning,
    showUnsyncedWarning,
    signOut,
  } = useSignOut(user?.id);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();

    if (!supabase) {
      setIsReady(true);
      return;
    }

    let active = true;

    void supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data.user);
      setIsReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setIsReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleSignOut() {
    if (await signOut()) {
      setUser(null);
      onNavigate?.();
    }
  }

  async function handleRequestSignOut() {
    if (await requestSignOut()) {
      setUser(null);
      onNavigate?.();
    }
  }

  const displayName = getDisplayName(user, profile?.displayName, t('signedOut'));
  const email =
    isReady && user?.email?.trim().toLocaleLowerCase() !== displayName.trim().toLocaleLowerCase()
      ? user?.email
      : null;

  return (
    <>
      <DropdownMenu onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={t('button')}
              className={cn(
                'text-foreground',
                floating && floatingActionTriggerClass,
                // The photograph is its own edge, as on the trigger.
                floating &&
                  avatarUrl &&
                  'overflow-hidden border-0 bg-transparent p-0 supports-[backdrop-filter]:bg-transparent',
              )}
              data-translucent-surface={floating ? '' : undefined}
              size={floating ? 'icon' : 'icon-sm'}
              type="button"
              variant="ghost"
            />
          }
        >
          {floating && avatarUrl ? (
            // Decorative: the button's label already says what it opens.
            <Image
              alt=""
              className="size-full rounded-full object-cover"
              height={44}
              src={avatarUrl}
              unoptimized
              width={44}
            />
          ) : (
            <UserRound aria-hidden="true" className={floating ? 'size-5' : 'size-4'} />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="px-2 py-2 tracking-normal normal-case">
              <span className="block truncate text-sm font-semibold text-foreground">
                {displayName}
              </span>
              {email ? (
                <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                  {email}
                </span>
              ) : null}
            </DropdownMenuLabel>
            {user ? <PlanMenuItem enabled={menuOpen} onNavigate={onNavigate} /> : null}
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          {user ? (
            <>
              <DropdownMenuLinkItem render={<Link href="/profile" onClick={onNavigate} />}>
                <UserRound aria-hidden="true" className="size-4" />
                {t('profile')}
              </DropdownMenuLinkItem>
              <DropdownMenuLinkItem render={<Link href="/settings" onClick={onNavigate} />}>
                <Settings aria-hidden="true" className="size-4" />
                {t('settings')}
              </DropdownMenuLinkItem>
              {/* The welcome tour, one tap from any screen, where a traveller
                  looks for help; it returns them to the page they left. */}
              <DropdownMenuLinkItem
                render={
                  <Link
                    href={`/onboarding?replay=1&next=${encodeURIComponent(pathname)}`}
                    onClick={onNavigate}
                  />
                }
              >
                <Signpost aria-hidden="true" className="size-4" />
                {t('welcomeTour')}
              </DropdownMenuLinkItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={isSigningOut}
                onClick={() => void handleRequestSignOut()}
                variant="destructive"
              >
                <LogOut aria-hidden="true" className="size-4" />
                {isSigningOut ? t('signingOut') : t('signOut')}
              </DropdownMenuItem>
              {hasSignOutError ? (
                <p className="px-2 py-1 text-xs text-destructive" role="alert">
                  {t('signOutError')}
                </p>
              ) : null}
            </>
          ) : (
            <>
              <DropdownMenuLinkItem render={<Link href="/sign-in" onClick={onNavigate} />}>
                <LogIn aria-hidden="true" className="size-4" />
                {t('signIn')}
              </DropdownMenuLinkItem>
              <DropdownMenuLinkItem render={<Link href="/sign-up" onClick={onNavigate} />}>
                <UserPlus aria-hidden="true" className="size-4" />
                {t('signUp')}
              </DropdownMenuLinkItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog onOpenChange={setShowUnsyncedWarning} open={showUnsyncedWarning}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('unsyncedSignOutTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('unsyncedSignOutDescription')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('keepSignedIn')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isSigningOut}
              onClick={() => void handleSignOut()}
              variant="destructive"
            >
              {isSigningOut ? t('signingOut') : t('discardAndSignOut')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/**
 * The traveller's plan, one tap from any screen (PRD 33). Opens Settings → Plan,
 * which holds the detail. Shown once the plan is known; never a guess.
 */
function PlanMenuItem({
  enabled,
  onNavigate,
}: Readonly<{ enabled: boolean; onNavigate?: () => void }>) {
  const t = useTranslations('account.plan');
  const { data: plan } = useAccountPlan(enabled);
  if (!plan) return null;
  const plus = plan.plan === 'plus';
  return (
    <DropdownMenuLinkItem
      className={cn('mb-1', plus && 'bg-surface-tint')}
      render={<Link href="/settings#plan" onClick={onNavigate} />}
    >
      <Icons.Plan
        aria-hidden="true"
        className={cn('size-4', plus ? 'text-brand' : 'text-muted-foreground')}
      />
      <span className="flex-1">{t(plan.plan)}</span>
      <span className="text-xs text-muted-foreground">{t('see')}</span>
    </DropdownMenuLinkItem>
  );
}
