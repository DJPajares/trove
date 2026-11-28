'use client';

import { ArrowLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';

import { ExperienceRatingControl } from '@/components/experience-rating';
import { MediaFrame } from '@/components/media-frame';
import { longDate } from '@/components/memories/journal-chapter';
import { JournalEmpty } from '@/components/memories/journal-empty';
import { PlanLockedNote } from '@/components/plan-locked-note';
import { useTripReadOnly } from '@/components/trip-provider';
import { Button } from '@/components/ui/button';
import type { Memory, MemoryPhoto } from '@/lib/memories/api';
import type { StoryDay } from '@/lib/memories/story';
import type { Trip } from '@/lib/trips/api';

const PHOTOS_SHOWN = 4;

/**
 * Memories on Free (PRD 31.2.1, 42.1): everything the traveller kept, by day,
 * each opening its editor. The Journal's reading experience is Plus; keeping,
 * seeing and curating memories is never locked.
 */
export function MemoriesDayList({
  days,
  onAdd,
  onOpen,
  onPhotoError,
  onRateDay,
  onRateTrip,
  trip,
}: Readonly<{
  days: readonly StoryDay[];
  onAdd: () => void;
  onOpen: (memory: Memory) => void;
  onPhotoError: (photo: MemoryPhoto) => void;
  onRateDay: (date: string) => void;
  onRateTrip: () => void;
  trip: Trip;
}>) {
  const t = useTranslations('memories.dayList');
  const journal = useTranslations('memories.journal');
  const plan = useTranslations('plan.locked');
  const locale = useLocale();
  const readOnly = useTripReadOnly();
  // Ratings and reflections are the traveller's own too, so they stay here.
  const rateable = (day: StoryDay) =>
    Boolean(day.experience) || (day.date >= trip.startDate && day.date <= trip.endDate);
  const time = (memory: Memory) => {
    if (!memory.capturedLocalTime) return null;
    const [hour, minute] = memory.capturedLocalTime.split(':').map(Number);
    if (hour === undefined || minute === undefined) return null;
    return new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(1970, 0, 1, hour, minute)));
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-8 pb-12" data-slot="memories-day-list">
      <header className="space-y-4">
        <Link
          className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          href={`/trips/${trip.id}`}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {journal('backToTrip')}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-journal text-[2rem] leading-tight font-normal text-foreground">
            {t('title', { trip: trip.name })}
          </h1>
          {days.length ? (
            <Button disabled={readOnly} onClick={onAdd} type="button" variant="outline">
              <Plus aria-hidden="true" data-icon="inline-start" />
              {t('add')}
            </Button>
          ) : null}
        </div>
        <div className="space-y-1">
          <ExperienceRatingControl
            label={journal('rateTrip')}
            onOpen={onRateTrip}
            rating={trip.experienceRating}
          />
          {trip.experienceNote ? (
            <p className="text-sm leading-6 whitespace-pre-line text-muted-foreground">
              {trip.experienceNote}
            </p>
          ) : null}
        </div>
        <PlanLockedNote>{plan('journal')}</PlanLockedNote>
      </header>

      {days.length === 0 ? (
        <JournalEmpty lifecycle={trip.lifecycle} onAdd={onAdd} />
      ) : (
        days.map((day) => (
          <section
            aria-labelledby={`memories-day-${day.date}`}
            className="space-y-3"
            key={day.date}
          >
            <div className="space-y-1">
              <h2
                className="scroll-mt-[calc(var(--safe-top)+var(--header-height)+1rem)] text-base font-semibold"
                id={`memories-day-${day.date}`}
              >
                {longDate(day.date, locale)}
              </h2>
              {rateable(day) ? (
                <ExperienceRatingControl
                  label={journal('rateDay', { date: longDate(day.date, locale) })}
                  onOpen={() => onRateDay(day.date)}
                  rating={day.experience?.rating ?? null}
                />
              ) : null}
              {day.experience?.note ? (
                <p className="text-sm leading-6 whitespace-pre-line text-muted-foreground">
                  {day.experience.note}
                </p>
              ) : null}
            </div>
            {day.memories.length ? (
              <ul className="space-y-3">
                {day.memories.map((memory) => {
                  const shown = memory.photos.slice(0, PHOTOS_SHOWN);
                  const more = memory.photos.length - shown.length;
                  const at = time(memory);
                  const body = (
                    <>
                      {shown.length ? (
                        <span className="grid grid-cols-4 gap-1.5">
                          {shown.map((photo, index) => (
                            <span className="relative" key={photo.id}>
                              <MediaFrame
                                alt=""
                                className="aspect-square w-full rounded-[var(--radius-md)]"
                                dataSlot="memories-day-list-photo"
                                onUnreachable={() => onPhotoError(photo)}
                                sizes="8rem"
                                source={
                                  photo.url
                                    ? { kind: 'memory', url: photo.url }
                                    : { kind: 'fallback' }
                                }
                                variant="card"
                              />
                              {more > 0 && index === shown.length - 1 ? (
                                <span className="absolute inset-0 flex items-center justify-center rounded-[var(--radius-md)] bg-black/45 text-sm font-semibold text-white">
                                  {t('morePhotos', { count: more })}
                                </span>
                              ) : null}
                            </span>
                          ))}
                        </span>
                      ) : null}
                      {memory.note ? (
                        <span className="line-clamp-4 block text-sm leading-6 whitespace-pre-line text-foreground">
                          {memory.note}
                        </span>
                      ) : null}
                      <span className="block text-xs text-muted-foreground">
                        {[at, memory.tripPlace?.name ?? memory.itineraryItem?.label]
                          .filter(Boolean)
                          .join(' · ') || t('photos', { count: memory.photos.length })}
                      </span>
                    </>
                  );
                  const card =
                    'block w-full space-y-2.5 rounded-[var(--radius-lg)] border border-border-subtle bg-card p-3 text-left';
                  // A read-only trip (archived, or not yet loaded) shows its
                  // memories without offering to change them.
                  return (
                    <li key={memory.id}>
                      {readOnly ? (
                        <div className={card} id={`memory-${memory.id}`}>
                          {body}
                        </div>
                      ) : (
                        <button
                          className={`${card} transition-colors hover:bg-surface-tint focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none`}
                          id={`memory-${memory.id}`}
                          onClick={() => onOpen(memory)}
                          type="button"
                        >
                          {body}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
        ))
      )}
    </div>
  );
}
