'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, CircleAlert, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';

import { TripMedia } from '@/components/trip-media';
import { TripPlanningPreferencesFields } from '@/components/trip-planning-preferences';
import { readTripPlanningPreferences, type TripPlanningPreferences } from '@trove/types';
import { TripOptionalDetails } from '@/components/trip-optional-details';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@/components/ui/collapsible';
import { footerDeleteClassName } from '@/components/ui/footer-actions';
import { useEditorialImages } from '@/hooks/use-editorial-images';
import {
  editorialCoverImage,
  editorialSubjectKey,
  type EditorialSubject,
} from '@/lib/media/editorial-images';
import { removeTripQueries, TRIP_DATE_QUERY_ROOTS } from '@/lib/query/trip-invalidation';
import { CountryMultiCombobox } from '@/components/country-multi-combobox';
import { resolveTripMediaSource } from '@/lib/media/trip-media';
import {
  editorialCoverSubjectName,
  hasOptionalTripDetails,
  hasTripCountries,
  isValidPartySize,
  moveTripRange,
  tripTimeZoneInput,
} from '@/lib/trips/form';
import { TripShrinkReview } from '@/components/trip-shrink-review';
import type { DayNoteResolution, TripShrinkImpact } from '@trove/types';
import { DatePicker } from '@/components/date-picker';
import { TripShareDisclosure } from '@/components/trip-share-disclosure';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Input } from '@/components/ui/input';
import { SheetFooter } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import {
  createTrip,
  removeTripCover,
  saveTrip,
  TripApiError,
  type Trip,
  type TripInput,
  uploadTripCover,
} from '@/lib/trips/api';
import { atlasTripPlaces } from '@/lib/atlas/picks';
import * as Icons from '@/lib/icons';
import { cn } from '@/lib/utils';
import type { TripCreationPrefill } from '@/components/trip-creation-provider';
import { ScrollShadow } from '@/components/ui/scroll-shadow';

type TripFormProps = {
  /**
   * The other way to start a trip, offered where Cancel would sit. The
   * creation sheet passes "Plan with AI" so the two ways in mirror each other;
   * the sheet's own close button still dismisses it.
   */
  alternative?: { icon?: ReactNode; label: string; onClick: () => void };
  /** Countries a new trip starts with, such as the guide it was started from. */
  initialCountries?: readonly string[];
  /** Rich prefill template (name, countries, destinations, suggested dates, attribution). */
  initialPrefill?: TripCreationPrefill;
  onCancel: () => void;
  onDelete?: () => void;
  onSaved: (trip: Trip) => void;
  trip: Trip | null;
};

type FormState = {
  planningPreferences: TripPlanningPreferences;
  countries: string[];
  coverPhotoPath: string | null;
  description: string;
  endDate: string;
  name: string;
  partySize: string;
  planningReadiness: 'in_progress' | 'ready';
  startDate: string;
  visibility: 'private' | 'public';
};

type PendingShrink = {
  impact: TripShrinkImpact;
  feedback: string | null;
  input: TripInput;
  uploadedPath: string | null;
};

function getToday() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function createInitialForm(
  trip: Trip | null,
  initialCountries?: readonly string[],
  initialPrefill?: TripCreationPrefill,
): FormState {
  const today = getToday();

  return {
    planningPreferences: readTripPlanningPreferences(trip?.planningPreferences),
    countries: trip?.countries ?? [...(initialPrefill?.countries ?? initialCountries ?? [])],
    coverPhotoPath: trip?.coverPhotoPath ?? null,
    description: trip?.description ?? initialPrefill?.description ?? '',
    endDate: trip?.endDate ?? initialPrefill?.endDate ?? today,
    name: trip?.name ?? initialPrefill?.name ?? '',
    partySize: String(trip?.partySize ?? 1),
    planningReadiness: trip?.planningReadiness ?? 'in_progress',
    startDate: trip?.startDate ?? initialPrefill?.startDate ?? today,
    visibility: trip?.visibility ?? 'private',
  };
}

export function TripForm({
  alternative,
  initialCountries,
  initialPrefill,
  onCancel,
  onDelete,
  onSaved,
  trip,
}: TripFormProps) {
  const queryClient = useQueryClient();
  const t = useTranslations('trips');
  const plan = useTranslations('plan');
  const preferencesT = useTranslations('planningPreferences');
  const [form, setForm] = useState(() => createInitialForm(trip, initialCountries, initialPrefill));
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(trip?.coverPhotoUrl ?? null);
  const [error, setError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  // A trip that already carries optional detail opens showing it: a traveller
  // must never have to go looking for what they set themselves.
  const [detailsOpen, setDetailsOpen] = useState(
    () => hasOptionalTripDetails(trip) || Boolean(initialPrefill?.description),
  );
  const [pendingDetailsFocus, setPendingDetailsFocus] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saving'>('idle');
  /** Set before React can re-render, so a second tap has something to hit. */
  const savingRef = useRef(false);
  const [pendingShrink, setPendingShrink] = useState<PendingShrink | null>(null);
  const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  useEffect(() => {
    return () => {
      if (coverPreview?.startsWith('blob:')) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  // The panel's fields are unmounted while it is closed, so focus has to wait
  // for the open to land rather than following the click that caused it.
  useEffect(() => {
    if (!pendingDetailsFocus || !detailsOpen) return;
    document.getElementById('trip-party-size')?.focus();
    setPendingDetailsFocus(false);
  }, [detailsOpen, pendingDetailsFocus]);

  // Keep the saved first destination as the default cover-photo subject.
  const coverSubjectName = editorialCoverSubjectName(
    trip?.destinations.map((destination) => destination.name) ?? [],
  );

  const coverSubject: EditorialSubject | null =
    trip && coverSubjectName
      ? { category: 'destination', name: coverSubjectName, tripId: trip?.id }
      : null;
  const editorialImages = useEditorialImages(coverSubject ? [coverSubject] : []);
  const coverEditorial =
    coverSubject && trip
      ? editorialCoverImage(editorialImages.get(editorialSubjectKey(coverSubject)), trip.id)
      : null;

  function updateField<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setError(null);
    if (field === 'startDate' || field === 'endDate') setDateError(null);
  }

  /** The same thing for a group of fields the form does not own the markup of. */
  function updateFields(changes: Partial<FormState>) {
    setForm((current) => ({ ...current, ...changes }));
    setError(null);
  }

  /**
   * Picking a new start date on an existing trip moves it rather than resizing
   * it: the end date follows, and the itinerary inside keeps its shape. A trip
   * being created has no plan to protect and no length to preserve yet, so
   * there the two dates stay the independent fields they have always been.
   */
  function updateStartDate(value: string) {
    if (!trip) {
      updateField('startDate', value);
      return;
    }

    updateFields(moveTripRange(form, value));
    setDateError(null);
  }

  function handleCoverChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (!file) return;

    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 8 * 1024 * 1024
    ) {
      setError(t('coverInvalid'));
      return;
    }

    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
    setForm((current) => ({ ...current, coverPhotoPath: null }));
  }

  function buildInput(coverPhotoPath: string | null): TripInput | null {
    const partySize = Number(form.partySize);
    if (!form.name.trim()) {
      setError(t('nameRequired'));
      return null;
    }
    if (!hasTripCountries(form.countries)) {
      setError(t('countriesRequired'));
      return null;
    }
    if (!form.startDate || !form.endDate || form.endDate < form.startDate) {
      setDateError(t('dateRangeError'));
      return null;
    }
    if (!isValidPartySize(form.partySize)) {
      setError(t('partySizeError'));
      return null;
    }

    return {
      planningPreferences: form.planningPreferences,
      countries: form.countries,
      coverPhotoPath,
      description: form.description.trim() || null,
      ...(!trip && initialPrefill?.destinations?.length
        ? { destinations: [...initialPrefill.destinations] }
        : {}),
      // Atlas picks and guide places arrive with the trip in the same request.
      ...(!trip && (initialPrefill?.atlasPicks?.length || initialPrefill?.atlasGuidePlaces?.length)
        ? {
            places: atlasTripPlaces(
              initialPrefill.atlasPicks ?? [],
              initialPrefill.atlasGuidePlaces ?? [],
            ),
          }
        : {}),
      ...tripTimeZoneInput(trip, form.countries, deviceTimeZone),
      endDate: form.endDate,
      name: form.name.trim(),
      partySize,
      planningReadiness: form.planningReadiness,
      startDate: form.startDate,
      visibility: form.visibility,
    };
  }

  async function finishSave(input: TripInput) {
    const previousPath = trip?.coverPhotoPath ?? null;
    const movedDates =
      Boolean(trip) && (trip?.startDate !== input.startDate || trip?.endDate !== input.endDate);
    const result = trip ? await saveTrip(trip.id, input) : await createTrip(input);

    if (previousPath && previousPath !== result.trip.coverPhotoPath) {
      await removeTripCover(previousPath).catch(() => undefined);
    }
    // Dropped rather than invalidated. An invalidated entry is only refetched
    // while something is watching it, and this form is opened from the trip
    // overview as often as from the itinerary - where nothing is - so marking it
    // stale left the itinerary tab drawing the plan from before the move. These
    // answers are not stale anyway, they are wrong, so there is nothing worth
    // showing while a refetch runs.
    //
    // Only when the calendar actually moved. Half of what this drops is asked
    // again at a provider's expense, so doing it after every rename would put a
    // Google bill on correcting a typo.
    if (movedDates) {
      removeTripQueries(queryClient, result.trip.id, TRIP_DATE_QUERY_ROOTS);
    }
    setPendingShrink(null);
    if (!trip) initialPrefill?.onCreated?.(result.trip);
    onSaved(result.trip);
  }

  /** Free's active-trip limit (PRD 42.2): says what frees a place. */
  function tripLimitMessage(saveError: unknown) {
    return saveError instanceof TripApiError && saveError.code === 'trip_limit_reached'
      ? plan('tripLimit')
      : null;
  }

  function showDateMoveError(saveError: unknown) {
    if (
      !(saveError instanceof TripApiError) ||
      saveError.code !== 'trip_date_move_invalid_local_time' ||
      !saveError.invalidMovedTime
    ) {
      return false;
    }

    const { itemLabel, localTime, targetDate } = saveError.invalidMovedTime;
    setDateError(
      t('dateMoveInvalidLocalTime', {
        date: targetDate,
        item: itemLabel ?? t('dateMoveUnnamedStop'),
        time: localTime,
      }),
    );
    return true;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    setError(null);
    setDateError(null);
    let input = buildInput(form.coverPhotoPath);
    if (!input) {
      // A rule that fires inside a closed panel is a silent one: open it and
      // put the traveller on the field that stopped the save.
      if (!isValidPartySize(form.partySize)) {
        setDetailsOpen(true);
        setPendingDetailsFocus(true);
      }
      return;
    }

    savingRef.current = true;
    setStatus('saving');

    let uploadedPath: string | null = null;

    try {
      if (coverFile) {
        uploadedPath = (await uploadTripCover(coverFile)).path;
        input = { ...input, coverPhotoPath: uploadedPath };
      }
      await finishSave(input);
    } catch (saveError) {
      if (
        saveError instanceof TripApiError &&
        saveError.code === 'trip_date_shrink_confirmation_required' &&
        saveError.impact
      ) {
        setPendingShrink({
          impact: saveError.impact,
          feedback: null,
          input,
          uploadedPath,
        });
        return;
      }

      if (uploadedPath) await removeTripCover(uploadedPath).catch(() => undefined);
      if (!showDateMoveError(saveError)) {
        setError(
          tripLimitMessage(saveError) ??
            (saveError instanceof TripApiError && saveError.code === 'trip_cover_upload_failed'
              ? t('coverError')
              : t('saveError')),
        );
      }
    } finally {
      // Released even on the way to the confirmation dialog, which is the one
      // path that leaves here still meaning to save.
      savingRef.current = false;
      setStatus('idle');
    }
  }

  async function confirmDateShrink(noteResolutions: DayNoteResolution[]) {
    // A disabled button only stops the click that comes after React has
    // re-rendered, and two taps land faster than that. This is the one save
    // that unschedules items, so the guard against sending it twice is a value
    // written now rather than a prop applied later.
    if (!pendingShrink || savingRef.current) return;
    savingRef.current = true;
    setStatus('saving');
    setError(null);

    try {
      await finishSave({
        ...pendingShrink.input,
        confirmDateShrink: true,
        shrinkRevision: pendingShrink.impact.revision,
        noteResolutions,
      });
    } catch (saveError) {
      if (saveError instanceof TripApiError && saveError.impact) {
        setPendingShrink({
          ...pendingShrink,
          impact: saveError.impact,
          feedback: t('shrink.changed'),
        });
        return;
      }
      if (saveError instanceof TripApiError && saveError.code === 'trip_date_conflict') {
        setPendingShrink({ ...pendingShrink, feedback: t('shrink.conflict') });
        return;
      }
      if (pendingShrink.uploadedPath) {
        await removeTripCover(pendingShrink.uploadedPath).catch(() => undefined);
      }
      setPendingShrink(null);
      if (!showDateMoveError(saveError)) setError(tripLimitMessage(saveError) ?? t('saveError'));
    } finally {
      savingRef.current = false;
      setStatus('idle');
    }
  }

  async function cancelDateShrink() {
    if (savingRef.current) return;
    if (pendingShrink?.uploadedPath) {
      await removeTripCover(pendingShrink.uploadedPath).catch(() => undefined);
    }
    setPendingShrink(null);
  }

  const tripNameField = (
    <Field data-invalid={!form.name.trim() && Boolean(error)}>
      <FieldLabel htmlFor="trip-name">{t('name')}</FieldLabel>
      <Input
        aria-invalid={!form.name.trim() && Boolean(error)}
        autoComplete="off"
        id="trip-name"
        maxLength={120}
        onChange={(event) => updateField('name', event.target.value)}
        placeholder={t('namePlaceholder')}
        required
        value={form.name}
      />
    </Field>
  );
  const tripDateFields = (
    <>
      <div className={cn('grid gap-4', trip ? 'sm:grid-cols-2' : 'grid-cols-2 gap-3')}>
        <Field data-invalid={Boolean(dateError)}>
          <FieldLabel htmlFor="trip-start-date">{t('startDate')}</FieldLabel>
          <DatePicker
            aria-describedby={dateError ? 'trip-date-error' : undefined}
            aria-invalid={Boolean(dateError)}
            className={trip ? undefined : 'gap-1.5 px-2 text-sm'}
            id="trip-start-date"
            label={t('startDate')}
            onChange={updateStartDate}
            required
            value={form.startDate}
          />
        </Field>
        <Field data-invalid={Boolean(dateError)}>
          <FieldLabel htmlFor="trip-end-date">{t('endDate')}</FieldLabel>
          <DatePicker
            aria-describedby={dateError ? 'trip-date-error' : undefined}
            aria-invalid={Boolean(dateError)}
            className={trip ? undefined : 'gap-1.5 px-2 text-sm'}
            id="trip-end-date"
            label={t('endDate')}
            min={form.startDate}
            onChange={(value) => updateField('endDate', value)}
            required
            value={form.endDate}
          />
        </Field>
      </div>
      <FieldError id="trip-date-error">{dateError}</FieldError>
    </>
  );

  // Private or public, chosen with the rest of the trip. Public opens the trip to
  // anyone (PRD 8), so choosing it shows what a public trip carries before the
  // trip is saved - the same disclosure Share shows.
  const turningPublic = form.visibility === 'public' && trip?.visibility !== 'public';
  const visibilityOptions = [
    { hint: t('visibilityPrivateHint'), label: t('visibilityPrivate'), value: 'private' },
    { hint: t('visibilityPublicHint'), label: t('visibilityPublic'), value: 'public' },
  ] as const;
  const visibilityField = (
    <FieldSet className="gap-2">
      <FieldLegend className="mb-0" variant="label">
        {t('visibilityLabel')}
      </FieldLegend>
      <RadioGroup
        className="grid-cols-2"
        onValueChange={(value) => updateField('visibility', value as FormState['visibility'])}
        value={form.visibility}
      >
        {visibilityOptions.map((option) => (
          <label
            className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-lg)] border border-border-subtle bg-card p-3 transition-colors duration-[var(--motion-fast)] has-[[data-checked]]:border-primary has-[[data-checked]]:bg-surface-tint hover:bg-surface-hover motion-reduce:transition-none"
            key={option.value}
          >
            <RadioGroupItem className="mt-0.5" value={option.value} />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{option.label}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                {option.hint}
              </span>
            </span>
          </label>
        ))}
      </RadioGroup>
      {turningPublic ? (
        <TripShareDisclosure
          className="rounded-[var(--radius-lg)] bg-surface-tint p-3"
          trip={trip}
        />
      ) : null}
      {form.visibility === 'public' ? (
        <FieldDescription>{t('visibilityLinkHint')}</FieldDescription>
      ) : null}
    </FieldSet>
  );

  return (
    <>
      <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit}>
        <ScrollShadow className={cn('flex-1 px-5', trip ? 'space-y-8 pb-8' : 'space-y-6 pb-6')}>
          {error ? (
            <Alert role="alert" variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <section
            aria-label={trip ? undefined : t('creationEssentials')}
            aria-labelledby={trip ? 'trip-basics-heading' : undefined}
            className={cn(trip ? 'space-y-5' : 'space-y-6')}
          >
            {trip ? (
              <div>
                <h3 className="font-medium" id="trip-basics-heading">
                  {t('basicsTitle')}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">{t('basicsDescription')}</p>
              </div>
            ) : (
              tripNameField
            )}
            {trip ? tripNameField : null}
            {tripDateFields}
            {/* Only on an existing trip. Creation asks for the least it can, and
                a description is written once there is a trip to describe. */}
            {trip ? (
              <Field>
                <FieldLabel htmlFor="trip-description">{t('tripDescription')}</FieldLabel>
                <Textarea
                  id="trip-description"
                  maxLength={5_000}
                  onChange={(event) => updateField('description', event.target.value)}
                  placeholder={t('tripDescriptionPlaceholder')}
                  rows={3}
                  value={form.description}
                />
                <FieldDescription>{t('tripDescriptionHint')}</FieldDescription>
              </Field>
            ) : null}
            <Field>
              <FieldLabel htmlFor="trip-countries">{t('countries')}</FieldLabel>
              <CountryMultiCombobox
                aria-describedby="trip-countries-hint"
                aria-label={t('countries')}
                id="trip-countries"
                onValueChange={(countries) => updateField('countries', countries)}
                placeholder={t('countriesPlaceholder')}
                required
                value={form.countries}
              />
              <FieldDescription id="trip-countries-hint">{t('countriesHint')}</FieldDescription>
            </Field>
            {!trip &&
            (initialPrefill?.atlasPicks?.length || initialPrefill?.atlasGuidePlaces?.length) ? (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <Icons.Places aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
                {t('atlasPlacesCarried', {
                  guide: initialPrefill.atlasGuidePlaces?.length ?? 0,
                  picks: initialPrefill.atlasPicks?.length ?? 0,
                  total:
                    (initialPrefill.atlasPicks?.length ?? 0) +
                    (initialPrefill.atlasGuidePlaces?.length ?? 0),
                })}
              </p>
            ) : null}
            {visibilityField}
          </section>

          {trip ? (
            <>
              <section aria-labelledby="trip-cover-heading" className="space-y-4 border-t pt-7">
                <div>
                  <h3 className="font-medium" id="trip-cover-heading">
                    {t('coverTitle')}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t('coverHint')}</p>
                </div>
                {/* One frame for both answers. The shared ladder puts an upload
                above the suggestion, so removing an upload simply reveals the
                photograph underneath it again. */}
                <TripMedia
                  alt={t('coverAlt')}
                  className="aspect-[16/9] w-full"
                  sizes="(max-width: 640px) 100vw, 640px"
                  source={resolveTripMediaSource({
                    coverUrl: coverPreview,
                    editorial: coverEditorial,
                  })}
                  variant="card"
                />
                {coverEditorial && !coverPreview ? (
                  <p className="text-sm text-muted-foreground">
                    {t('coverEditorialHint', { name: coverSubjectName })}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  {/* The input this wraps is `sr-only`, so it is focusable but has
                  no ring of its own to show; the label wears it instead. */}
                  <label
                    className={cn(
                      buttonVariants({ variant: 'outline' }),
                      'cursor-pointer focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40',
                    )}
                  >
                    <ImagePlus aria-hidden="true" data-icon="inline-start" />
                    {coverPreview ? t('changeCover') : t('chooseCover')}
                    <Input
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={handleCoverChange}
                      type="file"
                    />
                  </label>
                  {coverPreview ? (
                    <Button
                      onClick={() => {
                        setCoverFile(null);
                        setCoverPreview(null);
                        setForm((current) => ({ ...current, coverPhotoPath: null }));
                      }}
                      type="button"
                      variant="ghost"
                    >
                      {t('removeCover')}
                    </Button>
                  ) : null}
                </div>
              </section>

              <section className="border-t pt-7">
                <Collapsible onOpenChange={setDetailsOpen} open={detailsOpen}>
                  <CollapsibleTrigger className="group w-full justify-between text-left">
                    <span>
                      <span className="block font-medium text-foreground">{t('moreDetails')}</span>
                      <span className="mt-1 block text-sm font-normal text-muted-foreground">
                        {t('moreDetailsHint')}
                      </span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className="shrink-0 transition-transform duration-[var(--motion-standard)] group-data-[panel-open]:rotate-180 motion-reduce:transition-none"
                    />
                  </CollapsibleTrigger>
                  <CollapsiblePanel>
                    <TripOptionalDetails
                      onChange={updateFields}
                      values={{
                        partySize: form.partySize,
                        planningReadiness: form.planningReadiness,
                      }}
                    />
                  </CollapsiblePanel>
                </Collapsible>
              </section>
            </>
          ) : null}
          <section className="border-t pt-6">
            <Collapsible
              defaultOpen={Boolean(
                trip?.planningPreferences?.pace ||
                trip?.planningPreferences?.interests.length ||
                trip?.planningPreferences?.unmatchedInterests.length,
              )}
            >
              <CollapsibleTrigger className="group w-full justify-between text-left">
                <span>
                  <span className="block font-medium">{preferencesT('title')}</span>
                  <span className="mt-1 block text-sm font-normal text-muted-foreground">
                    {preferencesT('hint')}
                  </span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="shrink-0 group-data-[panel-open]:rotate-180"
                />
              </CollapsibleTrigger>
              <CollapsiblePanel>
                <TripPlanningPreferencesFields
                  value={form.planningPreferences}
                  onChange={(value) => updateField('planningPreferences', value)}
                />
              </CollapsiblePanel>
            </Collapsible>
          </section>
        </ScrollShadow>

        <SheetFooter>
          {onDelete ? (
            <Button
              className={footerDeleteClassName}
              data-footer-lead
              disabled={status === 'saving'}
              onClick={onDelete}
              type="button"
              variant="ghost"
            >
              <Trash2 aria-hidden="true" data-icon="inline-start" />
              {t('deleteTrip')}
            </Button>
          ) : null}
          {alternative ? (
            <Button
              disabled={status === 'saving'}
              onClick={alternative.onClick}
              type="button"
              variant="outline"
            >
              {alternative.icon}
              {alternative.label}
            </Button>
          ) : (
            <Button
              disabled={status === 'saving'}
              onClick={onCancel}
              type="button"
              variant="outline"
            >
              {t('cancel')}
            </Button>
          )}
          <Button disabled={status === 'saving'} type="submit">
            {/* Moving a trip re-dates every day of it and every time on those
                days, which on a long trip is long enough that a label going
                grey reads as a screen that has stopped rather than one that
                is working. */}
            {status === 'saving' ? (
              <RefreshCw
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
                data-icon="inline-start"
              />
            ) : null}
            {status === 'saving' ? t('saving') : trip ? t('saveChanges') : t('createTrip')}
          </Button>
        </SheetFooter>
      </form>

      {pendingShrink ? (
        <TripShrinkReview
          key={pendingShrink.impact.revision}
          impact={pendingShrink.impact}
          feedback={pendingShrink.feedback}
          busy={status === 'saving'}
          onCancel={() => void cancelDateShrink()}
          onConfirm={(resolutions) => void confirmDateShrink(resolutions)}
        />
      ) : null}
    </>
  );
}
