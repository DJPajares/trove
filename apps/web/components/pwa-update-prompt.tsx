'use client';

import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { motionDuration, motionEase } from '@/lib/motion';
import { useAppUpdate } from '@/lib/updates/use-app-update';

/** Activation remains an explicit traveller action. */
export function PwaUpdatePrompt() {
  const t = useTranslations('pwaUpdate');
  const update = useAppUpdate();
  const targetVersion = update.waiting?.release?.version;
  const title = targetVersion ? t('titleWithVersion', { version: targetVersion }) : t('title');

  return (
    <AnimatePresence>
      {update.visible ? (
        <motion.div
          animate={{ opacity: 1 }}
          className="fixed top-[calc(0.75rem+var(--safe-top))] right-[max(0.75rem,var(--safe-right))] left-[max(0.75rem,var(--safe-left))] z-[calc(var(--layer-notice)+1)] mx-auto max-w-[25rem] md:top-auto md:right-[max(1rem,var(--safe-right))] md:bottom-[calc(1rem+var(--safe-bottom))] md:left-auto md:w-[25rem]"
          exit={{ opacity: 0 }}
          initial={{ opacity: 0 }}
          transition={{ duration: motionDuration.standard, ease: motionEase }}
        >
          <div className="rounded-[var(--radius-md)] border border-border-subtle bg-popover text-popover-foreground shadow-[var(--shadow-overlay)]">
            <p className="sr-only" role="status">
              {title}
            </p>
            <div className="flex flex-wrap items-center gap-1 p-2">
              <p className="min-w-28 flex-1 px-2 py-1 text-sm leading-5 font-medium">{title}</p>
              <Button
                className="h-auto min-h-11 min-w-22 max-w-full px-3 py-2 whitespace-normal"
                disabled={update.reloading}
                onClick={() => void update.reload()}
                size="sm"
              >
                {update.reloading ? t('reloading') : t('reload')}
              </Button>
              <Button
                aria-label={t('later')}
                disabled={update.reloading}
                onClick={update.dismiss}
                className="text-muted-foreground"
                size="icon"
                variant="ghost"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
            {update.reloadError ? (
              <p className="px-4 pb-3 text-sm leading-relaxed text-muted-foreground" role="alert">
                {t('reloadError')}
              </p>
            ) : null}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
