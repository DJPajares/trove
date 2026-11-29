# Trove — Product Requirements Document

**Status:** Approved as the definitive product-requirements source for implementation
**Product:** Trove  
**Category:** Travel Companion  
**Core philosophy:** **Plan it. Live it. Remember it.**

This document defines the current approved product, including the original MVP and approved extensions. It is a requirements contract, not a claim that every requirement has shipped or passed launch validation. Linear tracks implementation, dependencies, and known gaps; README and operational runbooks describe setup and delivery. Implementation differences do not silently amend this contract.

Section 36 summarizes current scope. Section 37 preserves the original delivery sequence as dependency guidance. Section 40 specifies Atlas, the destination guide. References to MVP rules elsewhere retain those baseline rules unless a narrower, explicit extension is stated.

## Section index

Agents: find the section you need here, then read only that section.

- §1 Product Overview
- §2 Goals
- §3 Technical Direction
- §4 Design Requirements
- §5 Core Product Architecture
- §6 Trip Lifecycle
- §7 Trip Creation
- §8 Trip Ownership & Sharing
- §9 Home
- §10 Trips
- §11 Places Data Model
- §12 Custom Places
- §13 Place Categories
- §14 Saved Places
- §15 Trip Places
- §16 Place Search Behavior
- §17 Itinerary
- §18 Routes & Maps
- §19 Reservations & Travel Logistics
- §20 Trip Mode
- §21 Preview Trip Mode
- §22 Expenses & Currency
- §23 Tasks
- §24 Notes
- §25 Trip Info
- §26 Tools
- §27 Notifications
- §28 Offline Requirements
- §29 Plan Score
- §30 Experience Rating
- §31 Memories
- §32 Internationalization & Localization
- §33 Profile & Settings
- §34 Onboarding
- §35 Future Features Register
- §36 Current Approved Scope
- §37 Delivery History and Dependency Guidance
- §38 Testing Strategy
- §39 Product Success Criteria
- §40 Atlas
- §41 Decision Log
- §42 Plans and Entitlements

---

# 1. Product Overview

Trove is a personal travel companion that helps users:

1. collect places they may want to visit,
2. plan trips and itineraries,
3. use those plans during actual travel,
4. capture moments with minimal effort, and
5. revisit completed journeys as curated memories.

Trove is not only an itinerary planner. It is designed to remain useful before, during, and after travel.

## 1.1 Product Principles

- Keep the interface simpler than the underlying capability.
- Show information contextually rather than exposing every feature at once.
- Use progressive disclosure.
- Avoid forcing optional data entry before it becomes useful.
- Keep global navigation stable.
- Make travel-critical information available offline.
- Keep future features compatible with the existing product model rather than creating parallel systems.
- Avoid engagement mechanics that make travelling feel like work.
- Keep the traveller in control: suggestions, scores, and inferred context never silently change their plan or declare them ready.
- Preserve private user content and distinguish planned, estimated, and actually recorded information.
- Make uncertainty and unavailable information understandable without inventing precision or requiring a fully filled-in plan.

## 1.2 Target Users

Trove primarily serves independent travellers managing their own leisure or mixed-purpose trips, including one person organizing a trip for companions. It supports short outings and multi-day, multi-destination travel without requiring a different product model.

The traveller wants a useful plan and easy access to travel details, not a travel-management job. A sparse itinerary, staying with friends, overnight transport, and time deliberately left open are valid. Party size describes the trip; it does not grant companions accounts or editing rights.

Group collaboration and business travel administration are not baseline workflows. Destination discovery happens in Atlas (Section 40); discovering other travellers' public trips is not a baseline workflow.

## 1.3 Major User Journeys

1. **Collect:** save a provider-backed or Custom Place for later, optionally organize it into collections, and reuse it in a trip without losing the global Saved relationship.
2. **Create:** enter the minimum trip details manually, or generate an AI draft, review assumptions and warnings, then Apply. Both paths lead to the same ordinary Trip.
3. **Plan:** gather Trip Places, schedule repeatable stops or label-only blocks, arrange days, and add reservations, tasks, notes, and costs only when useful. Preview rehearses this same plan; explicit edits are real edits.
4. **Prepare and share:** inspect the plan, optionally declare it Ready, prepare its full offline copy, and explicitly enable a read-only itinerary link when useful. These are independent actions.
5. **Travel:** use Trip Mode for the current stop, next action, directions, and relevant supporting information. Complete, skip, or change the plan; capture expenses and Memories with minimal interruption.
6. **Recover connectivity:** continue supported work from the prepared trip, keep queued changes through reloads, and synchronize without duplicates or silent loss. Resolve ambiguous conflicts explicitly.
7. **Remember:** revisit the completed trip through private Memories, correct captured context, curate Highlights, and optionally rate the actual experience. An uncompleted plan item is not evidence that a visit happened.

---

# 2. Goals

## 2.1 Primary Goals

- Make trip planning easier and less overwhelming.
- Provide a fast and flexible day-by-day itinerary experience.
- Make saved places reusable across future trips.
- Provide a useful in-trip operating mode.
- Allow users to preview Trip Mode before travel.
- Provide contextual route, timing, weather, task, reservation, and expense information.
- Preserve completed journeys through lightweight Memories.
- Offer bounded AI-assisted trip creation with a complete manual path, while remaining extensible for further AI, social, booking, discovery, translation, and native-app features.

## 2.2 Non-Goals for the Current Product

The current approved scope does not provide:

- social networking,
- real-time collaboration,
- public profiles beyond the read-only traveller profile in Section 8.3,
- assistant chat or autonomous replanning,
- business travel administration,
- a separate Travel Wallet,
- booking/purchasing,
- full offline turn-by-turn navigation,
- automatic email parsing,
- live flight tracking,
- health/sleep tracking,
- advanced accounting,
- automatic Smart Cost Forecasting,
- native iOS/Android apps,
- full multilingual UI.

AI-assisted trip creation (Section 7.6), owner-enabled read-only itinerary links (Section 8.2) with using them as your own trip (Section 8.1) or keeping them in Finds (Section 8.4), and read-only traveller profiles listing Public trips (Section 8.3) are approved extensions to the original MVP, as is Atlas, the destination guide (Section 40). None of them authorizes the broader AI, collaboration, or trip-discovery workflows deferred here.

---

# 3. Technical Direction

## 3.1 Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Base UI
- custom Trove Design System
- next-intl
- Serwist

## 3.2 Backend

- Fastify
- TypeScript
- Prisma

## 3.3 Platform

- Supabase PostgreSQL
- Supabase Auth
- Supabase Storage
- Vercel

## 3.4 Tooling

- pnpm
- Turborepo

## 3.5 Monorepo Structure

```text
trove/
├── apps/
│   ├── web/
│   └── api/
├── packages/
│   ├── db/
│   ├── types/
│   └── config/
```

Future native app:

```text
apps/
└── mobile/
```

The Fastify API should remain reusable by web and future native clients.

## 3.6 Authentication Foundation

- Use the existing Supabase project and Supabase Auth user pool.
- Email/password is the initial Trove sign-in method.
- Trove must not create a second credentials/account system for a user who already exists in the shared Supabase Auth project.
- The existing `auth.users.id` remains the identity anchor for Trove-owned Profile and domain data.
- Trove establishes and manages its own application session even when the underlying Supabase Auth user is shared with another app.
- Trove application/domain data must remain isolated from unrelated application data.
- A prepared trip may remain usable offline for the last authenticated Trove user without requiring a network re-authentication solely because connectivity is unavailable. Server-authorized operations resume when connectivity and a valid session are available.
- An unauthenticated visitor to the application root is served the signed-out landing experience. The root is never a protected path, so arriving without a session is a normal state rather than a redirect or an error.
- The same root serves Home once the visitor is authenticated. Only the signed-out branch differs.
- An authenticated visitor who reaches the sign-in or sign-up routes is sent on rather than shown a form they no longer need.
- A deep link into a protected path continues to return the visitor to that path after they sign in. The redirect target is validated as an application-relative path.

## 3.7 AI Provider Direction

- AI-assisted trip creation uses a server-only, provider-neutral generation boundary. Planner domain contracts, persistence, and clients must not depend on a provider-specific request or response shape.
- Vertex AI is the initial provider integration. Model identifiers, credentials, and development-credit arrangements belong in deployment configuration and the AI runbook, not in the product contract.
- Provider and model selection, timeouts, token budgets, availability, and budget controls are configuration-driven so changing provider/model does not change the planner contract or review UI.
- Local development may use Google Application Default Credentials. Deployed environments use server credentials managed outside source control. Credentials and provider authorization data never reach a browser bundle.
- Each user-initiated **Generate** or **Regenerate** action dispatches exactly one app-level model call. Provider grounding and deterministic validation are bounded non-model operations and do not create a conversational/follow-up loop.
- Global and budget kill switches may stop new model dispatches at any time. Disabling AI must not prevent manual trip creation or editing existing trips.
- Raw prompts, structured model output, and credentials must not appear in application logs, traces, error reporting, or content-free operational records.

---

# 4. Design Requirements

## 4.1 Design Language

Trove should feel:

- calm,
- premium but not luxury,
- modern but not futuristic,
- warm but not playful,
- visual but not social-media-like,
- minimal but not empty.

## 4.2 Visual Direction

Initial direction:

- olive green,
- warm ivory/off-white,
- restrained terracotta accents,
- warm walnut-brown typography,
- warm taupe as the neutral ramp for borders and secondary text,
- dark mode using a deep olive-black rather than pure black.

Exact color values are implementation/design decisions.

## 4.3 UI Foundation

Use shadcn/ui and Base UI as implementation foundations.

They must not define Trove's visual identity.

Build Trove-specific components for domain interactions such as:

- TripCard,
- PlaceCard,
- DayTimeline,
- ItineraryItem,
- Trip Mode views,
- Plan Score,
- MemoryCard,
- ExpenseSummary.

## 4.4 Responsive Design

Support:

- desktop,
- tablet,
- mobile.

Mobile should be the primary design reference for in-trip use.

Desktop/tablet should use additional space intelligently, including split itinerary/map layouts where appropriate.

Loading must preserve orientation. Keep the global shell and any already-rendered content visible during route changes and background refreshes; reserve the final geometry with layout-matched skeletons only where content has not loaded yet. Media must reserve its aspect ratio and use a stable placeholder until the image is ready. Do not fade the whole content canvas to blank, and respect reduced-motion preferences in every loading treatment.

## 4.5 Navigation

Global navigation is a signed-in surface. Its destinations all require a session, so a signed-out visitor is offered the product itself, its appearance control, and the two ways in — never a set of destinations that lead back to sign-in.

Primary global destinations:

- Home
- Trips
- Atlas
- Saved
- Tools

On desktop and tablet, the header contains Home, Trips, Atlas, Saved, and Tools. On mobile, the bottom bar contains Home, Trips, a centered Create action, Atlas, and Saved; Tools is reached from the floating button instead. Tools opens a dedicated launcher page and remains the current destination on each child tool route: the header marks it on desktop and tablet, and on mobile the bar marks no destination while the page heading names the tool.

Search, Notifications, the Light/Dark toggle, and Account share one floating button in the upper right on every signed-in form factor. On mobile, Tools joins them directly after Search. The button unfolds them downwards in that order, with the Account/Profile control at the bottom, and becomes a close control in the same position. Search leads because it is the only one that starts something rather than reporting on the app; Tools follows because it opens a destination rather than a setting.

On mobile, where the signed-in shell has no header, the floating control yields to the scroll direction so it never sits on top of a sticky trip or Trip Mode header. On desktop and tablet, it occupies the header's open right rail and remains available while the stable header is visible.

The Tools launcher (Kit) introduces Currency, Expenses and Checklists (Task Templates) as tiles, each with its name and one purpose-led sentence and no live state, linking to their independent pages. Its cover may carry one trip-specific shortcut, the next trip's currency rate. It never embeds every tool interface into one screen.

Trip Mode may introduce its own Now / Today / Map / Trip navigation, and on mobile that navigation takes the bottom bar for the duration: two navigations stacked on one phone screen is one too many, and the traveller's thumb can only reach the lower one. The Memories journal likewise brings its own controls to the bottom of the phone. The global bar and its Create action step aside while a Trip Mode route or the Memories journal is open, and return the moment it is left.

Neither Trip Mode nor the Memories journal may become the only way out. Wherever either replaces the global bar it must carry a permanent, visible Exit that returns to the trip it belongs to, from which the stable global navigation is one further tap — on every supported form factor. On desktop and tablet, where there is no thumb zone to compete for, the global navigation stays where it is and the experience's own controls sit in or beneath its header.

### Trip Navigation

Inside a trip, the trip itself is the subject: its name is the page heading on every trip screen. The Trip hub, Itinerary and supporting tools share the same photographic identity header: one status badge, country or destination, trip title, localized date range, inclusive day count, and the lifecycle stage line. Show Planning before departure, replacing it with Ready when the traveller has marked the plan ready; show Travelling now during the trip and Completed afterward. This display combines lifecycle and manual readiness without changing either stored field. Identity sits on the photograph at every viewport and uses the same typography and spacing, wrapping naturally on narrow screens.

Trove offers three core trip experiences:

- **Itinerary** — Plan it.
- **Trip Mode** — Live it.
- **Memories** — Remember it.

**Strict requirement:** Trip Mode, Preview and Memories must never appear in the shared trip page tab row — the row on the Trip hub, Itinerary, Expenses, Tasks, Reservations, and Trip Info — regardless of trip lifecycle, viewport, or entry point. That tab row contains only **Overview** (the Trip hub) and **Itinerary**, beside the supporting-tools menu, so every trip screen has a way back to the hub. Trip Mode and Memories each open as an experience of their own, with their own header and Exit, from contextual entry points: the trip hub's current chapter and contextual links, Home, the Trips library, and, for Memories, search results that open the journal at the matching Memory. Trip Mode's opening behavior and its own **Now / Today / Map / Trip** navigation remain unchanged. The Memories journal lives at the trip's `memories` address and is described in Section 31.2.

Supporting tool pages — Tasks, Reservations, Expenses, Trip Info, in that order — are reachable in one interaction from a single grouped menu on every trip screen, and must never occupy the primary navigation.

The trip's Places collection is a contextual drawer, never a standalone destination or an item in the supporting-tools menu. The itinerary opens it directly, as Section 16.1 describes; the Trip hub opens it alongside the journey’s destinations, and Trip Mode's Trip view retains a contextual drawer action. Plan Score prompts open the same drawer after closing any score sheet. Existing Places bookmarks and trip-place search results open the drawer over the Trip hub. Closing the drawer returns to the underlying screen; browser Back and Forward dismiss and reopen a locally opened drawer. Wherever a trip is summarised outside its own screens — the Trips library, for example — the three experiences are offered as themselves, with any supporting-tools menu following the same order.

The individual Trip landing page is the journey’s lifecycle-aware hub: identity, current context, and one purposeful next action. It keeps the uploaded or editorial trip cover stable across all stages. On mobile, the hub, Itinerary and every trip tool screen use a curved content sheet overlapping the photograph. Their shared identity sits on the photograph itself, above one stage line: itinerary coverage while planning, a countdown in the final week, the day's progress while travelling, and the traveller's rating once completed and rated. The sheet carries the trip's tab row and then its current chapter. Desktop retains the hub's split photograph/chapter composition, with the tab row beneath both; Itinerary and supporting tools use a full-width cover with the same tall photographic treatment. Planning leads with coverage and the first open day (or the first day when all are planned); departure within seven days changes the emphasis to reviewing the itinerary. Active travel follows the traveller’s clock, showing today’s day title and at most the current/relevant and next stop. Completed travel leads with up to three personal memory photographs and the traveller’s existing reflection/rating, with an intentional empty state when nothing has been captured. It never fabricates highlights or prompts for a rating here.

All three experiences remain reachable: one primary action and two quiet descriptive links. Supporting tools have a separate labeled menu, apart from trip management. The tools control names the current tool when one is open, and the tools sheet marks its active destination. The same trip actions menu is available on the hub, Itinerary and supporting tools: edit, move dates, share, planning readiness, offline preparation, and confirmed deletion. A successful deletion clears local copies and returns to the Trips library. The journey is shown as its towns in order, each with its day range and its days a tap away, read from stored addresses the way the planner names each day; when no day can be placed it falls back to the named destinations. It is geographic context, not a measured route or map. The description is progressively disclosed. Before and during travel, Plan Score opens its existing breakdown from a compact control and Insights shows one relevant item with access to the rest (today only during travel). Offline readiness is an action on the trip rather than a section of the hub: it opens from the trip actions menu, and remains in Trip Mode's Trip view and in Offline & Storage. Contextual open tasks and up to three pinned Trip Info facts remain close at hand. The hub reads stored, owner-scoped trip data and fresh permitted snapshots, never acquiring Places or routes for its preview; offline context is derived from the existing trip snapshot.

Trip lifecycle changes emphasis only. All three core experiences remain reachable at every stage through contextual entry points. The shared trip page tab row always contains only Overview and Itinerary; lifecycle-aware CTAs retain the emphasis below.

- **Planning:** Itinerary leads. Trip Mode is offered as Preview, opening at the first day.
- **Active:** Trip Mode leads.
- **Completed:** Memories leads. Trip Mode remains reachable as Preview, opening at the first day.

Whenever the current screen is not one of the three core experiences, its name must remain visible in the navigation so the user can always tell where they are. That includes tool pages reached from somewhere other than the menu. The Places drawer identifies itself in its sheet heading without changing the underlying screen’s navigation.

## 4.6 Accessibility

Applicable web UI should target **WCAG 2.2 AA**.

Important workflows must support:

- keyboard access,
- visible focus states,
- semantic labels/landmarks,
- accessible alternatives to drag-and-drop,
- sufficient contrast,
- usable zoom/text resizing,
- reduced-motion preferences,
- screen-reader-perceivable validation, error, and important dynamic states.

## 4.7 Signed-Out Experience

Trove is judged before anyone signs in, so the signed-out surface is part of the product rather than a gate in front of it.

The landing experience is built on **Plan it. Live it. Remember it.** and the three experiences it names — Itinerary, Trip Mode, Memories — presented in the same stable order they hold inside a trip.

Content rules:

- Describe only what Trove actually does.
- No testimonials, user counts, social proof, or fabricated screenshots.
- No claim the product does not deliver.

Sign-in and sign-up share the landing experience's framing, type, and spacing, and keep the existing email flow and its redirect behavior intact.

Mobile is the primary design reference, as it is everywhere else in Trove.

Out of scope: marketing sub-pages, pricing, analytics, and a CMS.

## 4.8 Editorial Imagery

Trove is a visual product, but the only photographs a traveller supplies are an optional trip cover and their Memories, and both arrive late. Editorial imagery fills that gap so a trip looks like a place from the moment it is created.

Editorial imagery is a **separate media track** from provider data. It is decorative, never functional: it stands in for a destination or a place, and it never claims to depict that exact building, room, or dish. Google Places photos remain excluded as a decorative source under 11.5, and this does not change that.

Rules:

- Sourced from a free editorial photography provider, resolved on demand for a destination name, or a place name and its category.
- Resolution is deterministic. The same subject resolves the same ordered collection across sessions and across travellers. The first photograph is the stable representative image used by covers and thumbnails.
- Prefer wide, place-first photography: architecture, scenery, streetscapes and the surrounding environment rather than portraits, selfies or lifestyle posing. Incidental people are welcome when the place remains the subject. Rank the existing search results using descriptive metadata and intrinsic dimensions; use a square or taller place photograph when no landscape qualifies, without additional provider requests. Fresh collections retain their normal lifetime.
- A collection contains at least one and at most three photographs. Place details may present the full collection as a carousel when Google has no usable photo of the place (11.5); other surfaces use its first photograph except day headers, which may use a distinct secondary trip photograph as fallback.
- Only each photograph's **reference** is stored: one unsized source URL, attribution metadata, intrinsic dimensions, provider alt text, and a dominant colour used as a loading placeholder. Responsive display URLs are derived at render time. Image bytes are never copied into Trove Storage, which stays user-owned media only.
- A stored collection is dated and re-resolved once stale, in the same spirit as 11.7. Fresh collections are read from Trove's database and never call the editorial provider.
- Attribution metadata is required whenever an image URL is returned, even where an authenticated surface intentionally does not render a visible credit. Public editorial surfaces may render the provider credit in their own layout; authenticated Home, Trips, and place details do not show photo-credit captions.
- Source permissions and attribution requirements must be compatible with this design. A hidden caption preference is not permission to omit attribution that a provider requires; use a compatible source or the branded fallback.
- Provider alt text is treated as a photographic description of the editorial image, not as factual information about the destination or Place. Place details may show it beneath the active photograph with that distinction clear.
- A subject with no photograph of its own draws on a **shared fallback pool**: photographs of its category rather than of it, resolved once and shared by every subject and every traveller. The pool is not a subject collection and is not bound by the three-photograph limit or the first-photograph rule — a surface picks from it by a stable seed of its own, so one trip keeps its photograph for life while the trip beside it shows a different one. A pool of one is what makes every trip look identical, which is the failure this exists to prevent.
- A global kill switch disables the service. Day headers retain bundled photographic artwork; other surfaces degrade to the branded fallback. The same final fallbacks apply to an unreachable provider, an exhausted rate limit, or a subject with no photograph and an empty pool.

The branded fallback stays load-bearing on Place and other media surfaces: live hotlinked editorial collections are not bundled into an offline trip copy. Day headers instead retain fixed, licensed photographic application artwork, shipped and precached with the app separately from live editorial collections. A tiny embedded photographic preview is reserved for when every image URL fails. This build-time artwork retains its provenance and is never stored in user-owned Trove Storage.

The branded Place fallback is specific to the place's category, using the taxonomy in section 13, so a hotel, a restaurant, and a museum never render the same placeholder. A place with no resolvable category — including every Custom Place — falls back to `other`.

### Trip and day photo roles

- The primary trip cover preserves the traveller's uploaded cover preference, otherwise the stable editorial representative. A distinct secondary trip photo is selected automatically from the same cached collection; when insufficient, one shared country collection may supplement it without replacing the primary cover association. No secondary-photo management UI is required.
- Planner and Trip Mode day headers share one deterministic photo ladder: a title-named Place/area or clear geographically grounded title theme, a prominent planned stop, the day's area, the secondary trip photo, the primary cover as an emergency fallback, then bundled photographic artwork. Empty days use the trip fallback rather than fabricating a day-area signal from the trip destination.
- Day imagery uses existing title, destination and Place context only. A small supported theme vocabulary guides decorative photography; generic or unsupported titles fall through. Unverified/generic results never masquerade as day-specific matches. Stop localities precede the overnight base; one stop may support photography without relaxing the stricter visible day-name rule.
- Resolve only the viewed day's bounded candidate batch: at most one title query, two stop queries and one area query. Reuse existing collections and in-flight work. Contextual query identity includes its geographic anchor and theme, cannot collide with canonical Place keys, and never overwrites trip-cover or Place associations. Contextual misses are negatively cached without requesting irrelevant generic imagery.
- Image-load failures advance the ordered photo ladder without repeatedly retrying failed URLs during a session. Header dimensions remain stable; photography stays decorative, readable text overlays remain, and reduced-motion preferences apply.
- Planner and Trip Mode day headers keep a calm media background while their complete photo ladder resolves, then the selected photograph's dominant colour while its image loads. Reveal the loaded photograph with one soft fade; no lower-priority photograph or bundled preview appears while a better intended source is pending. Keep the settled ladder stable for the viewed day's photo context, independent of row-photo loading and ordinary rerenders. Recalculate it for day navigation or photo-relevant edits. Slowness alone never triggers a fallback.

---

# 5. Core Product Architecture

```text
Trove
├── Home
├── Trips
│   └── Trip
│       ├── Overview (summary and entry points)
│       ├── Itinerary — Plan it.
│       │   └── Trip Places (contextual workspace)
│       ├── Trip Mode — Live it. (or Preview)
│       ├── Memories — Remember it.
│       └── Supporting tools
│           ├── Tasks
│           ├── Reservations / Accommodation
│           ├── Expenses
│           └── Trip Info
├── Atlas
│   ├── Where / When / What
│   └── Guide → Make it a trip
├── Saved
└── Tools
    ├── Currency
    └── Task Templates
```

The three core experiences have stable navigation under Section 4.5. Overview summarizes the trip; it is not a fourth core experience. Notes live with their context, not in a separate Notes destination. An enabled read-only itinerary link is a limited public projection of the same plan, not another owned trip.

Atlas is the destination guide (Section 40); its guides lead into ordinary Trips rather than a parallel planning system. Tools is a stable global destination, in the header on desktop and tablet and in the floating button on mobile. Its launcher provides one clear route to each tool without turning the page into a combined utilities dashboard.

## 5.1 Core Concepts

| Concept               | Meaning and boundary                                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Trip                  | One owned journey with inclusive dates, a description, and a shared planning/travel/memory context.                         |
| Place                 | An internal identity for a provider-backed location or a private Custom Place; it is not a visit.                           |
| Saved Place           | A user's global relationship to a Place for reuse across trips.                                                             |
| Trip Place            | A trip's working relationship to a Place, whether scheduled or only being considered.                                       |
| Itinerary item / stop | One occurrence of a Place or a label-only block, assigned to a day or Unscheduled. Repeated visits remain distinct.         |
| Reservation           | A record of a booking or logistics, optionally linked to a stop; it does not itself schedule a stop or record actual spend. |
| Memory                | Private user-authored media or text about the experience, with correctable captured context.                                |
| Trip description      | The traveller's framing of the trip; distinct from contextual reminders and from the post-trip story summary.               |

## 5.2 Independent Trip Signals

| Signal             | Question it answers                                                                |
| ------------------ | ---------------------------------------------------------------------------------- |
| Lifecycle          | Is the trip before, within, or after its dates in its reference timezone?          |
| Manual readiness   | Has the traveller declared the plan Ready?                                         |
| Itinerary coverage | How many trip days contain a scheduled item?                                       |
| Trip preparedness  | How much activity/base context is recorded? It does not judge actual preparedness. |
| Ready Offline      | Is the full required trip payload available on this device, and how fresh is it?   |
| Plan Score         | How does the plan evaluate against the available evidence?                         |
| Experience Rating  | How did the traveller rate the actual experience?                                  |

None substitutes for another. A Ready plan can be unavailable offline; an offline-ready trip can be sparsely planned; a high Plan Score does not predict enjoyment.

---

# 6. Trip Lifecycle

## 6.1 Lifecycle

A trip follows:

**Planning → Active → Completed**

The lifecycle is primarily derived from the trip's inclusive start/end dates.

`Upcoming` may be used as a display label but does not need to be a core stored lifecycle state.

Lifecycle date boundaries must use the trip's deterministic local reference timezone defined in Section 32.1 rather than the device timezone alone.

Rules:

- Before the local start date: Planning.
- From the local start date through the local end date, inclusive: Active.
- After the local end date: Completed.

### Changing Trip Dates

The plan is anchored to the start date: **Day 1 stays Day 1**. Moving the start shifts existing planning days by the same calendar-day offset. In the trip editor, changing the start carries the end with it to preserve duration unless the traveller also changes the end. Changing duration adds or removes days at the end, after any shift. Moving earlier and keeping the old end therefore appends empty days rather than prepending them.

- Retained planning days preserve their items, order, names, notes, explicit bases, and timezone context. Floating local plans preserve their local times; derived instants are recomputed under Section 32.1. A daylight-saving gap is surfaced for correction rather than silently choosing a different time.
- Bookings, authoritative transport instants, recorded expenses, captured Memories, and Experience Ratings keep their real-world dates. Existing Task due dates also stay fixed unless explicitly edited; an undated task may follow its planning attachment. Moving a plan must not move a flight, rewrite history, or infer new accommodation coverage from an old day association.
- Show records left outside the trip range or inconsistent with their moved planning attachment in their relevant supporting/history view. Preserve them for correction; do not hide or silently retime them.
- Before shortening a trip with affected content, show the impact and require confirmation. Items on removed days move to **Unscheduled**, preserving their metadata, execution state, Place relationships, and supporting records. Extending adds empty days.
- Day-only notes must be reassigned to a retained day or explicitly discarded before removal; a generic date-change confirmation is not consent to delete them. Day ratings and captured history remain accessible under their original dates even when those dates leave the itinerary range.
- Removing a day must not delete its Tasks, Reservations, Expenses, or Memories. Preserve their dated context and detach invalid planning links. Removing the day assignment from a floating item clears its derived scheduled instant; it does not clear an authoritative event instant.

### Trip archiving

Archiving is an owner-controlled collection state independent of date-based lifecycle and readiness. All trip content and sharing preferences are preserved. Archived trips are excluded from Home, the normal Trips library and counts, global search (including their trip-owned records), selectors, reminders and push dispatch. Independently Saved Places and existing public itinerary links remain available.

The trip actions menu offers Archive. Current/future trips confirm that reminders stop; past trips archive immediately with Undo. A dedicated Archived trips view supports name/destination filtering, browsing and Restore. Archived trips and owner bookmarks show a read-only banner; restore before changing content or entering Trip Mode/Preview. Existing confirmed permanent deletion remains a distinct management action. Restore uses the unchanged dates to determine current lifecycle and resumes ordinary future reminder eligibility without replaying missed pushes.

Archive/restore require connectivity. Resolve pending local writes before archiving. Prepared data is retained for offline reading; archived content cannot accept edits or a new preparation/refresh. When another device archives a trip with queued edits, preserve them as a visible conflict and require restoration before retrying. Offline cleanup distinguishes archived trips from deleted trips using an authoritative index of all owned trip IDs, never the filtered normal collection.

## 6.2 Planning Readiness

Planning readiness is separate from lifecycle:

- In Progress
- Ready

Rules:

- The user manually marks a trip Ready.
- Ready does not lock editing.
- Trip Mode activation does not depend on Ready.
- Preview Trip Mode is available regardless of readiness.
- Plan Score does not automatically change readiness.
- Lifecycle and Plan Score never set readiness; only the traveller does.
- Trove may suggest marking a plan Ready when the itinerary covers every trip day, and may point out an unmarked plan as departure approaches. Both only ask.
- Trip preparedness, like itinerary coverage, may be shown to the traveller and may inform what Trove asks. Neither ever sets readiness on its own.
- Planning trips marked Ready show that marker wherever trips are listed. The Planning section may group Ready and In Progress trips, ordered by date within each group; readiness never moves a trip into another lifecycle section.

---

# 7. Trip Creation

## 7.1 Required Fields

- Trip name
- Country or countries
- Start date
- End date

Start/end dates are inclusive and end date cannot precede start date.

At least one country is required on every creation path, including AI Apply, and when countries are explicitly saved. Store declared countries as ordered ISO country codes rather than relying on parsing free-text destination names. A country's timezone is a fallback, not proof of the exact timezone of every stop. Legacy trips without countries remain usable without a forced migration or a new requirement on unrelated edits.

## 7.2 Optional Fields

- Destination(s)
- Cover photo
- Travel party size
- Starting location override
- Description

## 7.3 Destinations

- Zero, one, or multiple destinations are allowed.
- Destinations may represent cities, regions, or countries.
- A trip may span multiple countries without creating separate trips, which is
  why the required country field takes several.
- Destinations remain free text and optional. They say where inside a country a
  traveller is going; the country field says which countries, declared rather
  than inferred from those strings.
- Manual creation asks for countries and leaves destinations for later. AI creation may include reviewed destinations when applying the draft.
- A trip's reference time zone comes from its declared country when no
  destination resolves one, rather than from parsing a destination string. The
  declared country is also what an editorial photograph pictures a trip by when
  it has no destination and no cover of its own.

## 7.4 Starting Location

- User Profile contains a default home location.
- A trip may override this with a specific Starting Location.
- Starting Location represents where the traveller begins the trip.
- For the first trip day, Starting Location is used as the origin of the first calculated route segment only when there is no more specific explicit origin for that segment and the day does not begin from an explicit/inferred Daily Base.
- If a Daily Base applies to the first day, normal day routing starts from that Daily Base; Starting Location does not create an automatic extra route leg to the base. Travel from Starting Location to the first-day base must be represented explicitly in the itinerary/logistics if the user wants it routed.
- Starting Location is not the automatic base for every trip day and remains separate from Daily Base and Accommodation.

## 7.5 Travel Party

- Store an optional numeric party size.
- Default to 1.
- Traveller names are not required.
- Traveller identity and collaboration are separate concepts.

## 7.6 AI-Assisted Trip Creation

AI-assisted trip creation is the first approved AI product capability. It is an accelerator into the standard Trove planning model, not a parallel AI-only trip or itinerary system.

### 7.6.1 Entry and Interaction Model

- The primary AI entry is one free-form prompt. A traveller may name one or more places, ask Trove to suggest a destination, provide dates, describe activities, reserve work time, record meetings or transport, identify Must Go places, or state any other planning constraint in ordinary language.
- The interaction is not a chat. Trove does not ask follow-up questions before generation. Missing information is filled using the explicit assumptions below and disclosed in the draft.
- One submission starts one **Generate** action and exactly one app-level model call. **Regenerate** also uses exactly one app-level model call and creates a new draft revision only when it succeeds.
- The AI prompt is the primary trip-creation entry, but the existing manual creation route remains a complete fallback. Missing credentials, provider failure, quota exhaustion, cancellation, or a kill switch must never block manual trip creation.
- No Trip or ordinary planning record is created until the traveller reviews a valid draft and confirms **Apply**.

### 7.6.2 Assumptions and Planning Rules

- Every inferred value is represented as a reviewable assumption. The draft never presents an inference as traveller-supplied fact.
- When dates are missing, the model retains the requested inclusive duration within the account’s configured entitlement, defaulting to five days when no duration is supplied. Application code then assigns that duration beginning on the next Friday that is at least 14 calendar days after generation. The model does not invent exact dates outside this rule.
- When destination is missing, the model may infer a destination from the prompt, Profile home location, season, and selected trip length. The inferred destination and rationale are disclosed.
- AI may recommend identifiable lodging near planned overnight locations unless the traveller declines recommendations. Recommendations are assigned nights and disclosed as suggestions, never bookings or claims of checked availability/prices. Prefer fewer hotel changes; preserve overnight transport and intentional no-stay nights.
- Every named accommodation is retained independently. Resolve nights from dates, relative dates, night counts, or clear whole-trip intent. Missing or conflicting dates remain unassigned and are disclosed after drafting, without follow-up questions or replacement lodging. An explicitly named main stay wins; otherwise choose the most assigned nights across repeated visits, breaking ties by earliest arrival.
- Default pace is balanced: two to three anchor activities on a full day, with lighter arrival and departure days.
- Traveller-supplied exact times are retained as fixed commitments. Other activities begin with Morning/Afternoon/Evening/Anytime intent, then Trove assigns an estimated exact local time when its deterministic timing pass can find a feasible placement from the itinerary order, duration, and available opening-hours/route evidence. When it cannot, the original daypart remains the honest fallback.
- Work, meetings, supplied transport, and intentional free time use normal itinerary items/blocks rather than new record types.
- User-supplied fixed commitments, Must Go requirements, exact times, and other declared hard constraints outrank suggestions. Final validation may reorder flexible suggestions or move them to **Unscheduled**, but it must not move a fixed commitment, with one exception: when two of the traveller's own fixed commitments overlap, the earlier keeps its time and the later starts once the earlier ends (or moves to Unscheduled when the day has no room), relaxed to flexible and disclosed on the item as a non-blocking note.
- Trove, not the model, chooses how each generated leg is travelled: walking for a short hop (up to about 1.2 km straight-line), public transport across a city (up to about 40 km), and driving only beyond that or where the routing provider finds no transit route, in which case the same leg is routed once more by car. Legs to and from the day's stay, which a run does not route, take the mode by distance alone. Apply stores these modes on the Trip; the model is prompted to cluster each day so consecutive stops are walkable.
- The traveller's own Saved Places inform generation. The request may include up to 40 of their most recently saved provider-backed places, with name and address, from identity Trove already stores within its freshness limit. The model prefers them where the trip goes near them and they genuinely suit a stop. It never adds one only because it was listed, and never relocates the trip for one. They are traveller data, not instructions.
- A generated trip may span at most the account’s plan limit (Section 42): **10 inclusive days on Free**, **20 on Plus**. It may contain at most **12 provider-backed real-place items on Free** and **24 on Plus**; 24 remains the structural ceiling for every plan. Each run snapshots both limits; existing reviewable drafts retain their original limits. Custom labels/blocks do not bypass feasibility rules, and repeated references to the same real Place do not justify provider-call fan-out.

### 7.6.3 Grounding and Validation

- Generated destinations and real-place suggestions are resolved on demand through the provider rules in Sections 11 and 16. A confident provider identity reuses the canonical Trove Place.
- Generation supplies known official/local search names and locality hints without claiming provider verification. Reconciliation resolves destinations first, uses their geographic context, and permits at most one initial lookup and one recovery lookup per place. Provider-confirmed alternate names can establish identity across languages; ranking, proximity, country-only agreement, or fuzzy names alone cannot. Equally supported matches remain ambiguous. Recovery uses existing Google search capabilities and shares the same run budget and deadline.
- A suggestion that matches one of the traveller's Saved Places exactly, by name and locality, is grounded on that Place's stored identity and costs no Text Search. Anything less certain is resolved through the normal search.
- The complete Generate or Regenerate run may make at most **50 outbound Google calls**, shared across Text Search (New), place/detail evidence, opening-hours checks, and route checks. Provider usage accounting records the AI-planner source and billable SKU.
- Text Search and final checks request the cheapest field mask that satisfies the reviewed surface. Mutable provider data such as opening hours remains on-demand evidence and is never permanently cached as Trove-owned truth.
- Trove never fabricates provider IDs, coordinates, addresses, opening hours, routes, ratings, or confidence. Evidence needed after the provider cap is reached is labeled **Not checked**.
- An unresolved, ambiguous, unavailable, or over-cap suggestion becomes a Custom Place with an optional useful AI note and an explicit unverified/not-checked state. This does not by itself prevent Apply. All retained accommodations, including undated named stays and recommendations, become Trip Places categorized Accommodation/Stay on Apply. A stay with known nights keeps those nights either way: unverified, it remains a location-less Custom Place Stay rather than being dropped. When matching a named stay, a lodging listing is preferred over a same-named restaurant or bar.
- After grounding, deterministic validation checks schema validity, duplicate places, hard-constraint conflicts, opening-hours evidence, route feasibility, and supported entity limits. A malformed or invalid result never creates partial Trip data.
- Before validation, Trove repairs the model's output deterministically rather than failing the run or spending another model call: unusable field values take safe defaults, broken references are cleared, claims a model may not make (exact times, traveller-owned durations, Must Go, hard constraints) are relaxed, and a traveller's hard commitment the model omitted or changed is filled in from its constraint. Timing conflicts are settled the same way: a suggestion that crowds out a commitment or cannot be reached in time moves to Unscheduled. Only output that is not a usable object at all fails a run. Each repair is recorded as content-free telemetry.

### 7.6.4 Draft Review and Apply

- The review uses the normal itinerary and map language and shows assumptions, Custom Places, unverified/not-checked evidence, conflicts, how much of the plan was verified, and material warnings. Verification means the place's identity was resolved; it is not a guarantee of hours, route feasibility, or availability. Provider names need not be part of the decision copy, but required source attribution remains available under Section 11.
- The final validated draft receives a Plan Score before it becomes reviewable, using the same cache-only evaluator and normalized evidence reader as a retained draft. Scoring makes no additional provider or model requests. The shared thresholds in Section 29 determine whether a number is shown; insufficient evidence withholds it. An immutable plan does not make its evidence permanently fresh: retain its evidence/evaluation timestamps and apply the age limits in Section 29.5. A missing, incompatible, or stale review assessment is rechecked automatically from cached evidence without regenerating the itinerary.
- The existing generation response also proposes concise day names grounded in scheduled items. Validate each name after deterministic moves and removals; if its supporting items no longer survive on that day, use a concise surviving main-activity label, or the date for an empty day. Day names remain editable after Apply and never affect scoring inputs.
- The draft is immutable. It is exactly what the run produced, and no surface may reorder, retime, replace, remove, or otherwise edit it. A traveller who wants a different plan uses Regenerate.
- Review accepts trip title and optional description overrides as session metadata. They persist across reloads and Regenerate, carry to the Trip on Apply, and do not change the draft revision. Clearing a title override restores the generated title. Neither field edits the itinerary.
- Review must also resolve the required country metadata before Apply. Inferred countries are disclosed as assumptions; the traveller can supply or correct them without a new model call. Countries cannot be silently omitted or invented. A correction does not rewrite the immutable stops or dates; it invalidates any assessment dependent on the previous country/timezone context. Correcting metadata is not a way to relocate the generated itinerary; that requires Regenerate or ordinary editing after Apply.
- Regenerate reserves an AI Planner credit under the same rules as Generate and preserves the previous valid draft if it fails.
- Warnings inform the review and never gate Apply. The generation harness settles timing conflicts itself, so no warning requires acknowledgement before the traveller creates the trip.
- Apply is authenticated, atomic, revision-safe, and idempotent. A failure creates no partial records, and concurrent/repeated successful requests resolve to the same applied Trip.
- Apply may create only the reviewed **Trip, destinations, Daily Bases, Trip Places, Custom Places, and itinerary items**. It must not create Saved Place relationships, reservations, Tasks, Notes, Expenses, budgets, Memories, notifications, bookings, or other trip records.
- Applied records use the existing domain models, ownership rules, and editing surfaces. An AI-created Trip is an ordinary Trove Trip after Apply.
- Reusing the draft's score on Apply preserves the original evidence age and estimates' provenance. Apply never resets the score's freshness clock; expired evidence cannot become a fresh numeric score on the new Trip. A stale assessment does not prevent Apply.

### 7.6.5 Sessions, Quotas, Retention, and Recovery

- Trove creates an owner-scoped `AiPlanningSession` before model dispatch. It stores lifecycle status/stage, raw prompt while needed, schema-versioned draft JSON, optimistic draft revision, expiry, and the applied Trip reference.
- Generation is synchronous from the traveller's perspective but resumable: refreshing the client recovers the same session, current stage, and latest valid revision rather than starting another run.
- A failed initial Generate creates no Trip. A failed Regenerate preserves the prior valid draft and revision.
- A content-free `AiGenerationRun` records provider, model, token counts, latency, result/error classification, and timestamps for operations. Durable credit accounting is separate from this telemetry. It stores no prompt or model output.
- Plan entitlements are server-owned and defined in a centralized, type-safe code configuration; user assignments, subscription status, usage and renewal periods live in the database. The plans are Free and Plus (Section 42). Free receives **3 AI Planner credits once per account**. Plus receives **10 credits per month**, renewed on its UTC activation anniversary with month-end clamping and no rollover. Allowances are snapshotted when a period is granted, so a change of allowance applies to new periods only: accounts that already hold a Free lifetime period keep its original allowance, and a current Plus period keeps the allowance it was granted with. Former Paid assignments become Plus, keeping their monthly anchor and current-period balance. Assignments default to active. An inactive Plus assignment uses Free entitlements and its existing Free lifetime balance while retaining its Plus history and monthly anchor; reactivation does not replenish usage.
- An accepted dispatch atomically reserves one credit. A valid completed draft consumes it. Provider/system failure, invalid output, timeout, or expiry releases it. Explicit user cancellation after dispatch consumes the credit; cancellation before dispatch is free. Reads, review metadata corrections, and Apply use no credits. Durable action idempotency and settlement records survive the 30-day telemetry window.
- A separate configurable per-account burst guard defaults to **five starts per minute**, independent of the credit allowance. The former rolling daily quota is removed.
- Explicit requests beyond the plan’s itinerary-day limit are rejected locally before model or Google calls. Normalized excessive date ranges are rejected before Google grounding, with the reservation released; Trove never silently shortens them.
- Dedicated scoped, expiring operator credentials authorize targeted, audited admin usage resets and plan assignments. Normal user tokens and scheduler credentials cannot authorize these operations. Resets preserve the renewal period and history; active generations prevent reset or plan changes. Subscription provider integration is a later concern.
- Unapplied planning sessions have a hard access cutoff seven days after creation: at or after expiry they cannot be read, regenerated, or applied, even if scheduled maintenance has not run. A server access attempt scrubs their private content; scheduled maintenance scrubs untouched sessions on its next successful run. Physical cleanup may lag during an infrastructure outage and must be monitored as overdue.
- Apply or Cancel immediately removes the raw prompt, draft, review title and description, and derived score from the server. Cancelling generation keeps the traveller’s brief and choices in client memory for the current app visit, ready to edit or retry; explicit Start over, expiry, Apply, sign-out, and account change clear them. Expiry cleanup removes those same fields. Only the applied Trip's ordinary content and content-free operational/idempotency records may survive terminal-session cleanup.
- Content-free generation-run telemetry is retained for 30 days, then deleted. Ownership, cross-user isolation, and deletion follow the private-data rules in Section 33.3.
- Initial launch is available to all signed-in users after security, privacy, quality, cost, and browser-validation gates pass. It is not a cohort-only feature, but global and budget kill switches remain mandatory.

### 7.6.6 Itinerary Duration Provenance

Each itinerary duration records one of:

- `USER_OWNED` — explicitly supplied or later edited by the traveller;
- `AI_ESTIMATED` — proposed by AI and not yet confirmed through a duration edit.

Existing and manually created itinerary durations are `USER_OWNED`. Editing an `AI_ESTIMATED` duration promotes it to `USER_OWNED`; provenance never silently changes in the opposite direction.

---

# 8. Trip Ownership & Sharing

Trips are **private by default and edited only by their owner**. Public trips (below) are the sole approved public exception, reached today through their read-only itinerary links (Section 8.2) and their owner's traveller profile (Section 8.3); they do not expose the whole Trip. A signed-in traveller who opens such a link may use it as their own trip (Section 8.1), which makes a new private Trip they own, not access to the original, or keep it in Finds to read later (Section 8.4).

The data model may remain future-ready for:

- trips shared with the user,
- saved/read-only itineraries created by others,
- copied trips,
- collaborators,
- public/private visibility,
- source/attribution relationships.

Future-ready concepts may include:

- owner,
- creator,
- visibility,
- collaborators,
- source trip,
- attribution,
- user-to-trip relationship.

Future-ready fields do not authorize additional collaboration or sharing workflows beyond Sections 8.1 and 8.2, or a discovery surface without its own specification.

**Trip visibility.** Every trip is either **Private** or **Public**, and new trips start Private. Public means the trip is open to anyone: its read-only itinerary link is on (Section 8.2), and it may appear around Trove, such as in Home discovery, search and the owner's profile, where other travellers can find it, read it and save it. Each of those surfaces still needs its own specification; the owner's profile has one (Section 8.3), and the others stay closed until theirs ships; the disclosure describes all of them now so that choosing Public is informed consent to them. The owner chooses visibility in three places, all writing the same stored setting: while creating the trip, while editing it, and through Share in the trip actions menu. The trip form and Share show the same disclosure of what a public trip reveals before it is saved, and choosing Public in the form is saved together with the rest of the trip, so a refused save leaves it Private. Trips made Public before this disclosure agreed only to the link: a discovery surface such as Home or search must not list one until its owner has confirmed Public again under the current disclosure. The owner's own profile is the exception: it shows every Public trip (Section 8.3). Whatever else lists a Public trip shows only what the link shows.

## 8.1 Using a Shared Trip as Your Own

A signed-in traveller reading a shared link (Section 8.2) may **Use this trip** to make a trip of their own from it. User-facing language is "Use this trip", "your trip" and "Based on {name}'s trip"; avoid copy, fork, clone, duplicate, source trip and attribution. This section calls the resulting trip a copy only for precision.

- The copy is an independent, private Trip owned by the traveller who saved it. It is fully editable, can be prepared offline, runs in Trip Mode and can itself be shared. Later edits to the original never reach it, and revoking or deleting the original does not affect it.
- Saving asks for a name (the original's by default) and a start date (the original's by default). Days keep their order and length, shifted to the new dates. Local clock times stay the same.
- The copy carries only what the link shows: the trip's name, description, countries and destinations; each day's name and notes; and each scheduled stop's name, address/custom location text, daypart, local times, duration and notes.
- Nothing private crosses over: Unscheduled items, Trip Places that are not scheduled, priority, costs/budgets/Expenses, completion/skip state, Tasks, Reservations, Trip Info, Memories, ratings, cover photos, planning preferences, daily bases and stays, and the share setting all stay behind. A copy always starts private.
- A scheduled stop linked to a shared Google Place is relinked to the same Place without a provider request. A stop linked to the original owner's Custom Place gets a new Custom Place owned by the copier, built from its shared name only; the owner's private Place, its coordinates and its notes are never linked or copied.
- **Always credit.** A copy shows "Based on {name}'s trip" in its identity area, naming the trip's original creator; a copy of a copy still names the first creator. The name is recorded when the copy is saved, so the credit survives the original being deleted or its creator renaming. Without a display name, the credit reads "a Trove traveller". The credit cannot be removed and does not link anywhere.
- Saving a copy requires server confirmation and is not queued offline. A failed save must not be presented as successful.

Shared With Me, collaborators, owner notifications about copies or kept trips, and public discovery remain deferred. A trip kept in Finds (Section 8.4) never runs the traveller's Trip Mode directly; it must be used as their own trip first.

## 8.2 Read-Only Itinerary Links

An owner may explicitly enable a link so companions can read the plan without an account, by setting the trip to Public (Section 8) from the trip form or from Share. Anyone who receives the link can read its limited contents and pass it on; it is not an invitation restricted to named people. Sharing stays off by default, is not enabled by copying a URL, and grants no editing rights.

The public projection contains only:

- trip name, description, countries, and inclusive dates;
- the owner's display name, and the original creator's display name when the trip is itself a copy;
- an opaque reference to the owner's traveller profile (Section 8.3), so their name can open it;
- scheduled days' dates, names, and notes;
- scheduled stops' names, addresses/custom location text, dayparts, local start/end times, durations, and notes, including scheduled Custom Places and label-only blocks.

It excludes Saved and Trip Place collections, Unscheduled items, costs/budgets/Expenses, priority, completion/skip state, provider IDs and coordinates, Tasks, Reservations and their documents, Trip Info, Memories, Experience Ratings, private media, and account details. Shared notes and addresses may contain personal information; the owner must see what will be disclosed before enabling sharing, including their display name and that people with the link can keep it in their Finds or use it as their own trip crediting them. While enabled, the link reflects subsequent edits to these shared fields.

Rules:

- Enabling and disabling sharing require server confirmation and are not queued offline. A failed change must not be presented as successful.
- After revocation, subsequent public reads must be denied, including through application/CDN caches. Private, revoked, missing, and deleted trips produce the same unavailable response. Revocation cannot recall a trip a recipient already viewed or used as their own; a trip kept in Finds stops being readable (Section 8.4).
- Public reads use only the allowlisted projection and permitted stored Place context; they cannot trigger billable provider calls or expose authenticated endpoints. Missing or expired provider detail degrades to available context.
- The page is excluded from indexing and discovery. It offers no maps, Trip Mode, collaborator management, expiry, or recipient permissions in the current scope. Its actions beyond reading are Use this trip (Section 8.1) and Save to Finds (Section 8.4).
- Private Custom Places remain owner-owned. Sharing a scheduled stop's name/address/notes exposes only that projection, not access to its underlying private Place record.

## 8.3 Traveller Profiles

Every traveller has a **public view** of their profile alongside their own private one. Anyone may open it, signed in or not, at an address built from an opaque traveller ID; there are no handles and no profile visibility setting. What a trip shows is decided by that trip's own visibility (Section 8).

- **Entry point.** The owner's name on a shared itinerary (Section 8.2) opens their public view. The "Based on {name}'s trip" credit on a copy still does not link anywhere.
- **Contents.** The public view is the traveller's own profile with everything that is not Public left out: their display name (or "a Trove traveller"), avatar, bio, home country and travel styles; travel at a glance; **Where they've been** (the map and country stamps); **Journeys**; **Favourite moments**; and a list of their Public trips. Every section is built only from their Public, unarchived trips, never Private ones, so it reveals nothing about a Private trip, including how many there are. Journeys, favourite moments and the trip list open each trip's read-only itinerary link rather than its journal.
- **What a Public trip shows here.** Its name, dates, countries and destinations (for the map and city count), its Experience Rating and note, and, once it has ended, up to three of its own Memory photos, served through short-lived signed links. Memories of Private trips are never read. The profile cover photo is shown only when it is a Memory photo from a Public trip; otherwise Trove's own artwork stands in.
- **Empty and unknown.** A traveller with no Public trips still has a public view, saying they have nothing to show yet. An unknown or malformed traveller ID gets one not-found response, identical in every case.
- **The owner's own view.** The private profile offers a way to see the public view as others do, and the public view tells its owner that this is what others see.
- Public reads follow the same rules as Section 8.2: no caching between database and reader, no billable provider call, no editorial imagery lookup, rate limited, and excluded from indexing. The avatar, cover and Memory photos are served through short-lived signed links to the traveller's own stored photos.

Following, messaging, traveller search, Home discovery and any other public profile field remain deferred.

## 8.4 Keeping a Shared Trip in Finds

A signed-in traveller reading another traveller's Public trip (Section 8.2) may **Save to Finds** to keep it for ideas, without making a trip of their own. Finds then shows it in a **Trips** section above their places and collections; opening one opens the trip's read-only link. The same action reads **In Finds** once kept and removes it when pressed again.

- A kept trip is a live reference, never a copy. It shows the owner's current shared fields and only those the link shows: name, owner display name (or "a Trove traveller"), countries and dates. Finds lists nothing else about it.
- It is listed only while the trip is Public. When its owner makes it Private or deletes it, it drops out of Finds without notice and reveals nothing about why; if it is made Public again it returns. Deleting the trip deletes the keep.
- A traveller cannot keep their own trip. Keeping the same trip twice keeps it once.
- Keeping and removing require server confirmation and are not queued offline. A failed change must not be presented as successful. A signed-out reader is sent to sign in and returns with the trip kept.
- A kept trip cannot run in Trip Mode, be prepared offline or be edited. To travel with it, the traveller uses it as their own trip (Section 8.1).
- Its owner is not told who kept it, and no count of keeps is shown anywhere.

---

# 9. Home

Home is contextual and should show the most relevant current state.

## 9.1 No Upcoming Trip

Prioritize:

- Create Trip,
- previous Memories.

Saved Places are not surfaced on Home. They have a destination of their own in
global navigation, and a list of them here competed with the one thing this
state exists to offer.

## 9.2 Upcoming/Planning Trip

Prioritize:

- next trip,
- countdown,
- readiness,
- Continue Planning,
- Preview Trip Mode,
- relevant preparation/offline readiness when useful.

The following coverage measures are the only defined planning-progress indicators. Do not add another generic score or status beside them.

### Itinerary coverage

Home and Trips may show **itinerary coverage** as a compact informational
measure for planning and active trips. It answers how many trip days have at
least one scheduled itinerary item; it does not judge the quality of the plan.

- `plannedDays`: trip days containing at least one itinerary item assigned to
  that day.
- `totalDays`: every itinerary day in the inclusive trip date range.
- `percentage`: `round(plannedDays / totalDays * 100)`.
- Unscheduled itinerary items, daily bases, tasks, and reservations do not
  count toward coverage.
- Coverage is independent from trip lifecycle, manual readiness, and Plan
  Score. It must never change any of them.
- Completed-trip surfaces omit coverage.

### Trip preparedness

Home and Trips may show **trip preparedness** as a compact informational
measure for trips still being planned. It describes recorded activity/base coverage, not whether the traveller is prepared to depart.

Where itinerary coverage counts days with items, preparedness also counts days with a recorded base. A base is not proof of a booked hotel or a night covered. Flexible days, stays with friends, and overnight transport do not require artificial items or accommodation entries to satisfy this measure. Low coverage never blocks travel or manual Ready.

- `daysPlanned`: trip days containing at least one itinerary item assigned to
  that day. The same measure as coverage's `plannedDays`, reused rather than
  redefined.
- `daysWithStay`: trip days with a resolvable base - a daily base, a daily
  base departure, or an accommodation reservation covering that day. It
  resolves the same way the itinerary's own routing resolves a day's base, so
  the measure and the itinerary can never disagree.
- The two components carry equal weight.
- `percentage`: of the two marks available per trip day, the share actually
  made.
- A single-day trip has no night to cover, so the stay component does not
  apply and preparedness uses only the planned-days percentage. A component that does not
  apply leaves the denominator rather than scoring zero.
- Preparedness is advisory. It is independent from trip lifecycle, manual
  readiness, and Plan Score, and must never change any of them.
- Preparedness is not readiness and must never be labelled as it. Readiness is
  the traveller's own declaration; preparedness only describes what is on the
  plan.
- Planning-phase surfaces show it. Trips marked Ready, active trips, and
  completed trips omit it.

## 9.3 Active Trip

Prioritize:

- current trip,
- next itinerary item,
- Trip Mode, offered as continuing the trip rather than opening a mode.

Other trips remain accessible.

## 9.4 Recently Completed Trip

Prioritize:

- Review Memories,
- Experience Rating.

Home must not become a dense analytics dashboard.

---

# 10. Trips

Trips is the complete itinerary library.

MVP sections may include:

- Active
- Planning / Upcoming
- Past

Avoid making every section a permanent tab.

Future-only sections may include:

- Shared With Me
- Saved Itineraries

Future filters may include:

- All
- Mine
- Shared
- Saved
- Past

Shared and Saved-itinerary views must not be required by the initial MVP.

---

# 11. Places Data Model

## 11.1 Trove Place Identity

Trove owns the canonical internal identity and user relationships for a Place.

Trove does **not** pre-mine or permanently mirror the Google Places dataset.

Places should be resolved and created on demand when users interact with them.

Conceptually:

```text
Place
├── Trove internal ID
├── provider references
├── custom-place identity data
└── Trove/user relationships
```

## 11.2 Provider References

A Place may have one or more external provider references.

Initial provider:

- Google Places API (New)

Use a provider reference model such as:

```text
PlaceProviderRef
├── placeId
├── provider
└── externalPlaceId
```

The database should enforce uniqueness for the same provider + external ID.

Do not assume an external provider ID can never change.

The model should permit multiple historical/provider references to resolve to one Trove Place if needed later.

## 11.3 On-Demand Resolution

When the user selects a provider-backed place:

1. receive the provider Place ID,
2. find an existing provider reference,
3. reuse the existing Trove Place if found,
4. otherwise create a Trove Place and provider reference,
5. attach the requested Trove relationship.

Do not bulk-import provider Places during project setup.

## 11.4 Mutable Provider Data

The provider remains the source for mutable data such as:

- public rating,
- review count/reviews,
- opening hours,
- photos/photo references,
- provider description,
- phone,
- website,
- provider categories.

This evidence is resolved on demand for a normal Place/itinerary surface or planning acquisition flow that needs it, not persisted as a permanent Trove-owned dataset. Plan Scoring only reads evidence already available under Section 29.5 and never triggers acquisition. Necessary Google ratings, review counts and hours, and the up to three photos, website, phone and price level opened Place details show, may use the approved 30-day bounded evidence cache, separate from Trove-owned data, retaining their original age. Stored derived assessments follow their own expiry rules and must not become a back door for retaining raw mutable evidence.

Trove-owned data includes:

- Trove internal Place identity,
- provider references,
- user-created Custom Place identity data,
- notes,
- priority,
- Saved relationship,
- Trip Place relationship,
- itinerary relationship,
- Memories,
- tasks,
- other user-owned relationships/content.

Mutable provider data must not be treated as permanent canonical Trove truth.

## 11.5 Photos

Opened Place details use up to three Google photos of the place as their cover, held fixed while the details scroll. The photo references, and the display URLs resolved for them, live in the 30-day bounded evidence cache (11.4) and keep that evidence's original age. Opening Place details resolves only the first photo’s display URL, a separately billed request. The second and third photos resolve only when the traveller selects them by swiping, an arrow, or a photo indicator. Reuse successful resolutions within the evidence snapshot; do not prefetch adjacent photos or retry failures automatically. Itinerary, AI generation, scoring, list and identity/location paths never resolve photo media.

The API-only `GOOGLE_PLACE_PHOTO_LIMIT` controls how many of those ordered references are eligible for new photo media requests: integers from 0 to 3, defaulting to 3 when unset or blank. Invalid values disable new photo requests with a configuration warning. Lowering the limit preserves usable cached photos, all references, and their original expiry; cached images may remain visible above the new limit. At 0, no new Google Photo API requests occur. Without usable cached Google imagery, Place details use the existing editorial carousel and branded fallback. Photo policy never disables functional Place evidence, planning, or scoring. Reopening details rechecks presentation policy while retaining cached content; it does not invalidate provider evidence.

This is an accepted application policy, not a claim of provider permission: Google documents photo names as not cacheable and display URLs as short-lived. A stored URL that stops loading falls back to editorial imagery, and is replaced when the evidence is next acquired. Each Google photo shows its author attribution wherever it is displayed. Google Places photos are not a decorative source for trip covers or generic thumbnails.

Do not copy provider photo bytes into Trove Storage, image optimisation, or any cache of Trove's own; the page loads them from Google.

User-uploaded trip/Memory photos are separate user-owned content and may be stored privately by Trove.

Decorative photography is not provider data and does not come from here. It comes from the editorial image service in 4.8, which is a separate track with its own sourcing, caching, and attribution rules.

## 11.6 Duplicate Protection

Primary deduplication:

- provider,
- external provider Place ID.

Do not perform aggressive fuzzy merging automatically.

If future provider ID changes create possible duplicates, use careful matching/merge flows rather than risking incorrect automatic merges.

## 11.7 Provider Data Offline/Freshness Rules

- Trove may retain dated snapshots of durable Place display/location data and travel legs already requested by a user, subject to provider permission. The internal maximum is 30 days; shorter provider-specific limits take precedence. Fresh permitted snapshots should be reused, and stale snapshots refreshed on demand rather than through blanket background fetching.
- Provider-backed Places may use only provider-permitted cached display/location data for the offline experience.
- Provider-derived snapshots retain source, acquisition time, freshness, expiry and verification metadata internally for caching, scoring, debugging and refresh logic. Normal screens, cards, drawers, maps, details, tooltips and accessible descriptions omit cache-status labels and provider retrieval/verification timestamps. Keep required provider/photo attribution, useful travel metrics, applicable forecast/visit dates and closure warnings. Show a freshness warning only when it offers a concrete traveller action or is safety-critical; do not imply guaranteed current data. This presentation rule does not change acquisition, retention, TTL or refresh behavior.
- Stale data must not be presented as guaranteed current data when freshness materially affects a decision.
- When connectivity returns, Trove should refresh/re-resolve mutable provider data where appropriate.
- Trove must not promise permanent/full offline Google Places or Google Maps data.
- If provider-derived detail is unavailable offline, Trove should preserve understandable Trove-owned itinerary/relationship context rather than fabricate missing provider information.

## 11.8 Provider Cost and Attribution Boundaries

- Request the least expensive fields sufficient for the normal surface or acquisition flow; scoring is not an acquisition trigger. Identity/location-only use must not fetch hours, ratings, or photos merely because a richer response is available.
- Bound fan-out across trips, days, and repeated Places. Reuse permitted evidence within one operation; navigation and background refresh must not repeatedly purchase the same data without a product need.
- Preserve source/freshness metadata and required attribution. Editorial imagery follows Section 4.8 separately; its hidden credit captions do not waive attribution requirements for functional provider data.
- Provider outages, quotas, or kill switches must degrade enrichment without preventing access to Trove-owned plans or manual editing. Public itinerary reads never dispatch billable provider requests.
- Internal cache durations and UI preferences never override provider permissions. Do not claim that every field from a provider has the same caching or attribution allowance.

## 11.9 Place Categories

Trove describes what kind of place something is in its own travel categories: **Accommodation**, Food and drink, Things to do, Shopping, Transport and Destination, with Other only as the absence of one. A Place may have several.

- A provider Place's categories are derived on read from its cached provider types. No provider request is made to categorize, and provider type names never leave the server.
- A Custom Place has no provider types; its owner may assign categories, which travel with the Place to every trip.
- A provider Place is shared, so a traveller's additions are recorded on that trip's Trip Place - "we are staying here" for a home a provider knows only as an address. Additions never remove a derived category.
- A Trip Place the trip already treats as a stay - its default or range Stay, a day's start or end, or a linked accommodation Reservation - is recorded as Accommodation automatically, including existing trips.
- The Stay picker offers Accommodation places, plus any place already chosen as a Stay. Any other Trip Place can be used as a Stay in one step, which records it as Accommodation for that trip. Places and other collections continue to show every category, with an optional category filter.

---

# 12. Custom Places

Custom Places are first-class and user-owned/private in the MVP.

Examples:

- private home,
- local meeting point,
- custom viewpoint,
- temporary location,
- place missing from Google.

Minimum:

- Name

Optional:

- location,
- note.

Custom Places should work in:

- Saved,
- Trip Places,
- Itinerary,
- Memories.

A Custom Place with usable location data may also appear on Maps and participate in routing.

A locationless Custom Place remains valid and usable elsewhere, but it is not mappable/routable until location information is added.

The traveller may locate or correct a Custom Place later from its details. They can enter location information or explicitly request a lookup and choose a candidate. Ambiguous matches are presented for selection; failure leaves the Place unchanged and does not trigger retries on every visit. No bulk background resolution is implied.

Entering location information by hand updates the owned Custom Place's location and never converts it into a shared canonical provider Place.

Choosing a lookup candidate from a trip is an explicit link: that trip's Trip Place is pointed at the shared provider Place for the candidate, acquired like any itinerary selection (29.5), so the stop gains its provider details. The itinerary, reservation, expense, Memory, and day relationships held by the Trip Place follow it; if the trip already holds that provider Place, the two Trip Places merge. Saved Places and other trips keep the Custom Place. Affected maps and routes use the linked location. Provider-derived lookup data remains subject to Section 11.

---

# 13. Place Categories

Normalize provider types into a simple Trove taxonomy:

- Destination
- Things to do
- Food & drink
- Stay
- Shopping
- Transport
- Other

Provider-specific/raw types may be retained internally.

---

# 14. Saved Places

Saved is the user's global place collection.

It contains:

- Google-backed Places,
- Custom Places.

It does not contain itineraries.

## 14.1 Collections

Saved Places may belong to multiple collections.

Examples:

- Japan
- Coffee
- Beaches
- Weekend Ideas

Use collections rather than exclusive folders.

## 14.2 Relationship Independence

Saved Places and Trip Places are independent relationships.

Rules:

- Removing from Saved must not remove from Trip Places or itinerary items.
- Removing from Trip Places must not remove from Saved.
- Adding to Trip Places does not automatically globally save the Place.
- Use the same canonical Place where possible.
- Removing a relationship must not delete the canonical Place merely because one user/trip relationship no longer exists.

---

# 15. Trip Places

Trip Places are the trip-specific working collection.

A Trip Place represents:

> A Place being considered for this particular trip.

It does not need to already be scheduled.

Optional priority:

- Must Go
- Interested
- Maybe

Trip Place priority is editable from Trip places and a linked itinerary stop’s menu. It applies to every occurrence of that place within this trip. The Plan Score prompt to mark Must Go places explains the priority menu and opens the Trip Places drawer for an existing trip.

Sources:

- Global Saved Places,
- provider Places,
- Custom Places,
- newly selected places from Itinerary.

## 15.1 Trip Place ↔ Itinerary Invariants

- Every **place-backed itinerary item** must have a Trip Place relationship for that trip.
- Selecting an existing Trip Place for an itinerary item reuses it.
- Selecting a globally Saved Place for an itinerary item ensures the Trip Place relationship exists first.
- Selecting a provider-backed Place resolves/reuses the canonical Trove Place, ensures a Trip Place exists, then creates the itinerary item.
- Selecting a Custom Place ensures a Trip Place exists before creating a place-backed itinerary item.
- A plain custom-label itinerary item has no required Place or Trip Place relationship.
- Creating a Trip Place or place-backed itinerary item does not automatically create a global Saved relationship.
- Removing an itinerary item does not remove its Trip Place or Saved relationship.
- Repeated visits to the same Place are separate itinerary items sharing one Trip Place. Completing, skipping, or attaching a Task to one visit does not affect the others.
- A Trip Place referenced by itinerary items must not be silently deleted underneath those items. The user must first resolve/remove those itinerary references, or Trove must preserve the Trip Place relationship required by them.

---

# 16. Place Search Behavior

## 16.1 Adding to Trip Places

### Empty Search

Show all Global Saved Places first, ordered alphabetically by the name currently known. A provider-backed Place has no name in Trove until it resolves, so the order settles as names arrive rather than withholding the list.

Do not immediately load provider search results.

### Search Entered

Order:

1. matching Global Saved Places,
2. matching provider Places results.

Selecting a Saved Place creates/reuses the Trip Place relationship.

Custom Place creation remains available without requiring provider search. It is offered alongside the results in the same field rather than behind a separate mode, so the user is never asked what kind of Place they want before knowing whether it already exists. When a search is in progress, the custom option carries what was typed.

Trip Places are a trip-level collection, not a property of a day. The itinerary opens them in an on-demand workspace beside the day being planned, entered from the trip level rather than from the day, where a Place can be added to the trip, reviewed, prioritised, annotated, removed, or added to the open day without leaving the itinerary. The same drawer and collection serve the Trip hub, itinerary and Trip Mode. Only the active itinerary day supplies day-specific hours, distance and Add to day actions; the hub, itinerary Overview and Trip Mode show collection management without selecting a day. Nearby Saved Place suggestions, individual and bulk additions, and all Place management remain available inside the drawer.

## 16.2 Adding to an Itinerary Day

### Empty Search

Show all Trip Places first.

Do not request provider search solely because the picker opened.

### Search Entered

Order:

1. matching Trip Places,
2. matching provider Places,
3. custom place/custom label.

Relationship rules:

- Existing Trip Place → create itinerary item using that Trip Place.
- Global Saved Place → ensure Trip Place exists, then create itinerary item.
- Provider Place → resolve/reuse canonical Place, ensure Trip Place exists, then create itinerary item.
- Custom Place → ensure Trip Place exists, then create itinerary item.
- Plain custom label → create label-only itinerary item with no Place requirement.

None of these itinerary flows automatically create a global Saved relationship. Planner additions, including quick-add and first/between/last insertion, use the connected timing rules in §17.2.2. An explicit insertion position remains authoritative.

A scheduled stop's contextual menu offers **Rename stop** as a compact title-only edit. The title belongs to that itinerary item; it does not rename its Trip Place or canonical/provider Place. **Use place name** restores the linked place's display name. Planner cards, stop details, Trip Mode and itinerary summaries use the stop title where appropriate, while routing, hours, ratings, photos and reconciliation retain the original place identity. A label-only stop must keep a non-empty title.

## 16.3 Global Search

Global Trove Search is part of the MVP and should find Trove-owned information such as:

- Trips,
- Trip Places,
- Saved Places,
- Memories,
- Trip Info,
- Reservations,
- contextual Notes where useful.

Trove-owned matches should be primary. External/provider place discovery and Atlas guides (Section 40) may appear secondarily when useful, but must not replace the Trove-owned search corpus.

---

# 17. Itinerary

## 17.1 Day-Based Structure

Each date between the inclusive trip start/end dates produces a day in the itinerary.

Each day uses the deterministic local timezone rules in Section 32.1.

Trip-date-change behavior is authoritative in Section 6.1: moving the start preserves ordinal planning days, then duration changes are reconciled at the end. Removal requires the content-preservation and confirmation rules there.

## 17.2 Minimum Item

An itinerary item requires only:

- Place reference, or
- Custom label.

Examples:

- Hobbiton Movie Set
- Drive to Rotorua
- Free afternoon
- Flight SIN → AKL
- Dinner with Sarah

Users must not be forced to classify item type upfront.

## 17.2.1 Planning Surface

The itinerary is the primary planning workspace and should stay readable before it is capable.

- A day states its date once. The day picker identifies the day being chosen; the day heading names the day being planned. Its photographic masthead always renders through the shared day-photo ladder in Section 4.8, including empty and unnamed days.
- Day configuration — accommodation base, Daily Base, and optional day intent/availability (Section 29.6) — is available on request rather than displayed permanently. It describes how the day resolves, not what is planned in it.
- A day note is optional content, shown quietly when written and never presented as a field the day is waiting on.
- Stop descriptions stay compact, with Show more / Show less when their text is clipped, including unscheduled stops and Trip Mode. Opening-hours summaries retain useful hours and closure warnings without an “hours checked” date label; evidence freshness and expiry rules remain unchanged.
- A confirmed order conflict identifies the preceding stop, the earliest possible arrival after its visit and travel, and the saved start time, compared as destination-local calendar dates and wall-clock minutes. An earliest arrival is a lower bound, not a claim that the full visit fits. Home, trip, day and item timezone metadata or derived instants never shift these clocks or create a conflict. Diagnosing a conflict does not change saved times. Normal timing warnings and movement reviews omit technical timezone labels.
- Item actions are grouped in a single per-item menu rather than rendered as a permanent row of controls. The menu behaves identically on every form factor, so no action depends on hover.
- A linked stop may replace its quiet category tile with a compact exact editorial photograph for recognition. Resolve only the viewed day's rows near the viewport, using canonical Place names and shared reference caches; generic/area imagery and free-text activity captions do not qualify. Loading, missing matches, offline use and image failures retain the same category-tile footprint. Provider and named Custom Places follow the same rule; timeline structure, metadata and actions remain primary.
- The day map frames the day's own locations. Other trip Places stay visible as markers because knowing what is nearby is useful, but they must not drag the viewport away from where the traveller is actually going. A day with nothing located yet frames everything instead of framing nothing.

## 17.2.2 Connected Planner Timing

Planning times belong to each destination: 10:00 means 10:00 there, regardless of home, trip origin, device or previous stop. Scheduling, suggestions, validation, opening hours, durations, gaps, scoring and move/reorder decisions all use the same unconverted local calendar dates and clock minutes. A planning day has 1440 clock minutes, including daylight-saving dates; an explicit end defines the clock difference. A timezone change never retimes a stop or makes a local clock invalid. Optional derived instants for reminders/live travel do not feed planning and may be unavailable. Booking departure/arrival local dates and clocks remain independent protected endpoints; actual journey instants are retained separately and never used to shift ordinary plans. Location-derived daylight evidence is expressed in the visited place’s local hours, independent of trip/home/item timezone metadata.

One deterministic, cache-only scheduling engine detects conflicts and proposes complete start, duration and end slots for Planner additions, independent stop edits and item moves. Conflict repairs and Suggest timing share the same normalized input, constraints and target-slot calculation; retained dayparts never override an already exact stop unless the traveller explicitly chooses a daypart. Warnings offer Use [time range] for a complete feasible slot needing no neighboring changes, or Review [time range] when dependent changes must be accepted together. Suggest timing opens the same review for that dependent proposal. Pin earlier saved starts when repairing an existing stop; preserve later workable starts and gaps. If needed, propose shifts to following personal Fixed times only in this explicit group review, identifying each Fixed time and retaining its Fixed setting after acceptance. Bookings, authoritative transport and completed/skipped history remain protected. Review shows every changed stop and before/after range, and applies the complete group atomically; never shorten a visit to fit. Save revalidates its schedule revision. Review timing remains available, while moving to another day is progressively disclosed. Missing evidence, protected timing, and a lower arrival bound alone never enable one-tap application. It uses actual itinerary order, day availability, retained daypart intent, explicit durations/end times, existing place-type visit estimates, applicable split opening intervals, reservations, authoritative journeys and resolved start/end stays. Every proposed connection is rebuilt for the proposed order, including both insertion legs and stay legs. Cached routes take precedence over existing coordinate estimates; expired evidence becomes unknown. These paths make zero provider or model requests, including on cold caches.

Preserve workable flexible times and gaps. Recalculate the moved stop, then surrounding flexible stops only as needed; reassess source and destination days for cross-day moves. Explicit positions win over time sorting. Fixed times, bookings, authoritative transport and completed/skipped history never change automatically; incompatible booking dates/times receive a warning. Never shorten a visit or infer duration from available space. Missing duration or required travel leaves timing for review. Unknown hours qualify a suggestion instead of implying closure. New stop additions with no feasible time stay untimed; this does not apply to moving an existing stop. Infeasible moves preserve the original itinerary and exact slots until resolved and accepted; never clear an exact time to make a move succeed. Unresolvable blocks preserve neighboring times. Reserve return travel within availability; round new slots to five minutes with the existing 08:00 fallback, which alone is insufficient evidence. Prefer 15 minutes of slack before fixed activities, accept tighter feasible connections with a notice, and never shift workable stops solely to add slack.

Both editors combine timing into **When and how long?**. **Suggest timing** previews a complete range and duration with one useful explanation and consequential limitations. **Use this slot** fills editable form state; Save persists. Supported Place additions prefill their proposed slot, while manual edits invalidate pending previews and take precedence. A labelled **Flexible / Fixed** Select describes whether Trove may adjust timing. Suggested slots default to Flexible; manually entered exact times default to Fixed. Booked/authoritative timing explains its protection. Planner movements preview their proposed order and timing before saving. A confirmation dialog lists every affected stop with before/after dates and local time ranges. Accept saves the entire proposal; Cancel or dismissal leaves the itinerary unchanged. When suggestions cannot fit, the traveller can enter times and missing durations, preview again, and accept only a valid result. Manually changing a personal Fixed time is allowed explicitly; booking, authoritative journey and completed/skipped timing remains protected.

Planner additions and independent editor changes save the requested stop fields, then offer any further flexible timing adjustments for review. A compact notice opens a mobile bottom sheet (desktop side sheet) with each affected stop’s current and suggested time range, day context, and an action to open the stop in its itinerary. **Apply suggestion** accepts one feasible change; **Apply all suggestions** accepts the explicitly listed changes for that day atomically. Dependent changes must be accepted together, never applied to unselected neighbors silently. Closing the sheet preserves the proposal; **Keep current times** dismisses it without changing any times. Review refreshes from stored evidence; stale writes require a fresh review and renewed acceptance. Existing saved-change notices remain readable as Previous / Current with an Applied status. New offline edits queue a timing review on reconnect; suggested timing is never automatically accepted during replay. Actionable per-stop messages distinguish conflicts from missing duration/travel evidence. Whole-day previews are mutually compatible and selected rows apply atomically.

Persist `timingFlexibility` independently of provenance, and classify `APP_ESTIMATED` time/duration as estimated evidence. Unchanged suggested values retain their provenance; actual edits become traveller-owned. Legacy traveller/unclassified exact times remain fixed, legacy AI estimates remain flexible unless protected. Flexible exact slots retain daypart intent. Timing metadata participates in Plan Score revisions without changing weights. Derived warnings are recomputed rather than permanently stored. Linking an unresolved stop refreshes its dependent itinerary reads immediately; newly acquired route evidence rechecks timing and scoring without another item save or automatic schedule changes.

Ordinary Planner edits retain their `timingPolicy: reconcile_flexible` contract; other ordinary edit callers default to `preserve`, keeping Live Trip Mode and Preview editing behavior. Legacy organization and day-move endpoints reject unreviewed movement writes, including `timingPolicy: preserve`. Movement preview and apply use a shared cache-only in-memory calculation; apply revalidates the schedule revision and accepted proposal fingerprint before writing all affected days, order and timing in one serializable transaction. No intermediate order or timing reaches persistence or Plan Score. New or worsened known conflicts block completion; unrelated existing conflicts remain visible. Missing hours/travel evidence is disclosed, and manual timing may proceed if all known constraints pass. Intentionally untimed/daypart-only planning remains supported. A valid movement without timing changes or consequential limitations needs no additional dialog. Slot previews carry local start/end, duration, reasons, limitations, references and a schedule revision, retaining `localTime` compatibility. Save revalidates revisions, and stale atomic batch application returns a refresh conflict. Offline manual edits remain available. Movement requires a connection and never enters the offline queue. Older queued moves retain their intent for explicit preview/acceptance or discard on reconnect and are excluded from itinerary replay. Movement drafts stay outside canonical and offline snapshots. Scoring reads pause through preview, review, commit and canonical refresh; cancellation does not invalidate the score. Preserve localization, clock preferences, keyboard access, mobile layout, theme contrast and reduced motion.

## 17.3 Optional Item Data

Optional:

- exact time,
- explicit end time,
- Morning / Afternoon / Evening / Anytime,
- duration,
- notes,
- reservation,
- tasks,
- transport details,
- planned cost,
- linked actual Expense(s),
- priority,
- custom location.

An explicit end time requires an exact start and defines the duration; conflicting end-time and duration values cannot both be authoritative. A same-day end must follow its start. Overnight/cross-timezone transport uses explicit departure and arrival dates/timezones under Section 19.2 rather than guessing that an earlier clock time means tomorrow.

## 17.4 Reordering

Support:

- drag-and-drop, including by keyboard,
- move to another day,
- swap with another scheduled stop, including non-adjacent and cross-day exchanges,
- duplicate an unscheduled idea,
- remove,
- unschedule.

A scheduled stop's menu stays short: edit, priority for a linked Place, move to another day, swap, and remove. Moving a stop one place earlier or later within a day is the drag handle, and duplicating a scheduled stop, showing it on the map and opening it in Google Maps are not menu items: the stop's number selects it on the map and its place details carry the Google Maps link.

Drag-and-drop must not be the only mechanism: keyboard dragging, cross-day moves and swaps cover it. Drag, cross-day moves, scheduling/unscheduling, stop swaps, Better order and whole-day moves/exchanges share the movement preview/apply flow. A swap exchanges positions and day membership while preserving each stop’s duration, relationships and constraints. Better order commits one complete permutation, never a series of separately saved moves.

Deleting a stop does not delete linked Reservations, Tasks, Expenses, or Memories. Detach the removed stop link, preserve the records and their own dated context, and keep them reachable in the relevant trip views. Duplication creates another planning occurrence; it does not duplicate bookings, actual expenses, captured Memories, or completion/skip history.

## 17.5 Unscheduled

Provide an Unscheduled area for items not assigned to a day.

## 17.6 Travel-Time Item State

Planning order and travel-time execution state are separate.

Trip Mode uses these item states:

- upcoming,
- completed,
- skipped.

Rules:

- complete and skip can be undone,
- reordering remaining items preserves completed/skipped state,
- live Trip Mode edits mutate the same underlying itinerary used by planning,
- Preview uses the same underlying itinerary rather than a copy,
- simulated time in Preview must not automatically persist completed/skipped state.

---

# 18. Routes & Maps

## 18.1 Travel Segments

Show calculated travel between itinerary items.

Initial modes:

- Drive
- Transit
- Walk

Route calculations are estimates and should degrade honestly when location/provider data is unavailable.

## 18.2 Daily Route Summary

When the required route/location data is available, the MVP daily route summary must show:

- number of scheduled place-backed itinerary items,
- estimated travel time,
- distance.

If route/location data is incomplete, show the available item count and an honest unavailable/partial state for travel time or distance rather than fabricating values.

This contributes to Plan Score when enough evidence exists.

## 18.3 Map Integration

Tablet/desktop should support synchronized itinerary + map views.

Map and itinerary selection should stay in sync.

Across the planner, a focused day on the trip map, and Trip Mode/Preview, selecting a stop highlights its outgoing travel leg while keeping place actions available. A final stop without an outgoing leg highlights its incoming leg. Selecting a path highlights the complete leg and its endpoint markers, with direction, stop numbers, names, mode and available estimates. Other routes fade while the selected route preserves its travel-mode pattern and gains a contrasting outline. Crossings and shared paths offer an itinerary-ordered route chooser; a Routes control provides keyboard access to every day leg, including unavailable paths. Empty map space, dismissal or Escape clears selection before closing the map. Selection preserves the viewport, reuses loaded evidence and never acquires provider data or rebuilds the map. Day changes and invalidating itinerary edits clear selection. The All days overview remains unchanged.

Trove should initially hand off turn-by-turn navigation to Google Maps / Apple Maps.

Location permission is optional and should only be requested contextually when live location would materially help. Denial/unavailability must not prevent Trip Mode or itinerary use.

## 18.4 Daily Base

A day may have an explicit Daily Base.

Travellers see the Daily Base as their **Stay**. "Daily Base" and "Departure Base" remain the internal names.

Daily Base is distinct from trip Starting Location.

A trip may have a default Stay and non-overlapping date-range Stays, independent of accommodation Reservations. Ranges describe nights using **Arrive** (inclusive) and **Leave** (exclusive), for every kind of accommodation. Arriving October 19 and leaving October 20 means one night: October 19 starts at the previous stay and ends at the new stay; October 20 starts at the new stay. No check-in/out times are needed. The common flow is one place for the whole trip; date ranges and different start/end locations are progressively disclosed.

Resolve each endpoint using:

1. an explicit day override (a place, or intentionally no stay),
2. an explicit date-range Stay covering the previous night for the start, or the current night for the end,
3. an applicable Accommodation,
4. the trip default Stay,
5. no stay.

The trip default covers trip nights only: it does not establish a stay for the night before the trip begins or the evening of the final trip day. The final evening remains unset unless an applicable booking or explicit day choice supplies it. During the trip, the main/default Stay resumes after a temporary Stay unless a day exception says otherwise. The first morning stays empty unless a day override or applicable booking supplies a known stay. A different stay arriving on day one therefore supplies that evening's endpoint, without inventing a morning stay at the trip default. Existing Starting Location routing rules still apply when there is no starting stay.

Day settings distinguish inheriting the automatic stay from explicitly choosing no stay. The return endpoint may follow the start or be configured independently. Changing a trip default preserves day exceptions and ranges unless the traveller explicitly resets the day exceptions. Every day shows its effective stay and source. Adjacent ranges automatically resolve a transfer day from the previous stay to the next; day overrides remain available for exceptions rather than being required for an ordinary change of stay.

Stay means where the traveller is staying, whether a hotel, rental, friend's or family's home, or their own place. All use the same flow, with no booking required. Selection offers the trip's Accommodation places (Section 11.9); any other Trip Place, a contextual place search, or a Custom Place such as “Mum's house” can be chosen in one step and is then recorded as Accommodation for the trip. Choosing a Stay does not create a booking.

Overlapping range edits replace the selected coverage and preserve unaffected fragments, with a preview before save. Stay writes require connectivity; prepared snapshots retain the plan and resolved day endpoints for offline reading.

Planning ranges follow itinerary days when the trip is rescheduled, clip when shortened with range losses shown in shrink review, and stay bounded when lengthened. Both Arrive and Leave must stay within the travel dates, with at least one night between them. A one-day trip uses the trip default and day exceptions without a date-range action. The default covers new days. Reservation dates remain independent. Existing range dates adopt Arrive/Leave meaning; a legacy range with identical start/end dates is read as one night and normalized on the next save. Historical explicit per-day stays remain unchanged. AI Apply groups assigned named and explicitly disclosed recommended nights into defaults/ranges, retains unassigned accommodations as Trip Places, never adds a separate check-in stop for them, retaining day exceptions wherever needed to preserve every draft endpoint and score, including a known first-morning stay or final-evening endpoint.

Starting Location is **not** a fallback daily base. Its first-day route-origin behavior is defined in Section 7.4 and must not add an implicit route leg when a Daily Base already governs the start of the day.

An applicable Accommodation may provide the day's base automatically unless a day exception or date-range Stay overrides it.

If multiple accommodations could apply and Trove cannot determine the appropriate base safely from their dates/times, it must not guess; the day may remain without an inferred base until clarified.

Daily Base may affect:

- route calculations,
- day start/end,
- Trip Mode.

### 18.4.1 Departure Base

A day's base is normally symmetric except on an arrival, departure, or change
of stay. A day may also set a
separate **Departure Base** to override the return leg only, for the case
where the traveller leaves from one place and returns to a different one
(most commonly, a day spent checking out of one accommodation and into
another).

- Setting a Departure Base is optional. Automatic endpoints follow the previous
  and current nights independently, so an ordinary transfer needs no day override.
  An explicit start place can still use Same as start for its return, preserving
  existing manual day settings.
- When set, the Departure Base overrides only the end-of-day return leg; the
  day's base (explicit or inferred) continues to govern the start-of-day leg.
- Accommodation inference may resolve Departure Base independently of the
  start-of-day base on a **transition day**: if exactly two Accommodations
  apply to the day, and their check-out/check-in dates unambiguously
  identify which is ending and which is beginning that day, Trove infers the
  ending Accommodation as the day's base and the beginning Accommodation as
  its Departure Base. Anything more ambiguous (more than two applicable
  Accommodations, or dates that do not cleanly disambiguate) must not guess,
  per the rule above.
- The resolved start Stay supplies the day timezone before the existing item/trip fallbacks. Departure Base does not affect day timezone resolution (Section 32.1);
  timezone continues to resolve from the day's base only.
- Route rows must visually distinguish a start-of-day or return-to-base leg
  from an ordinary between-item leg, so the traveller can tell why the leg
  exists without needing to already know about Daily Base.

---

# 19. Reservations & Travel Logistics

Trove initially organizes bookings rather than selling travel products.

## 19.1 Reservation

Minimum:

- Title

Optional:

- date/time,
- booking/reference number,
- provider,
- attachment/document,
- notes,
- linked itinerary item,
- linked Place,
- planned cost (amount + ISO currency).

Possible reservation types include:

- flight,
- accommodation,
- restaurant,
- attraction,
- train,
- rental car,
- tour.

Classification should not be mandatory unless behavior depends on it. A Reservation that supplies Accommodation/Daily Base behavior must be explicitly identified as **Accommodation** (or stored using the equivalent accommodation subtype) so routing and applicable-day rules are deterministic.

## 19.2 Flights

Optional structured data:

- flight number,
- airline,
- departure airport/time,
- arrival airport/time,
- terminal/gate,
- booking reference,
- seat.

Cross-timezone transport must preserve separate local departure and arrival times/timezones.

## 19.3 Accommodation

Accommodation receives first-class support because it affects routing.

Possible data:

- check-in,
- check-out,
- Place/address,
- booking information,
- applicable trip days.

Accommodation may supply Daily Base context for the days on which it applies, subject to the precedence rules in Section 18.4. Booking data remains separate from planning Stays: editing or removing one does not edit or remove the other.

Known booking dates constrain morning and evening applicability even when Reservations are linked manually to days: check-in supplies the evening and check-out supplies the morning only. Undated linked days retain their existing behavior. Check-in and check-out retain the existing optional date fields in Reservations. Arrival instructions and specific time details can use reservation notes; they are not required to set a Stay. The day's Different start and end controls handle exceptional plans; normal transitions follow the Arrive/Leave dates automatically for hotels, friends' or family homes, and the traveller's own place.

---

# 20. Trip Mode

Trip Mode is the dedicated in-trip experience.

Planning asks:

> What could I do?

Trip Mode answers:

> What do I need right now?

Trip Mode operates on the same underlying trip/itinerary data as planning. It must not maintain a separate itinerary copy.

Trip Mode eligibility is date-derived for the selected owned trip using the lifecycle/timezone rules in Sections 6 and 32.1. Ready/In Progress does not gate Trip Mode.

Global navigation must remain reachable while Trip Mode provides its own Now / Today / Map / Trip navigation, under the terms in Section 4.5.

Trip Mode is read standing up, one-handed, outdoors, often while walking. Its header contains only a visible Exit and the trip's name as a quiet anchor. On live and Preview screens, at every viewport, center the name on the horizontal screen midpoint with equal space reserved for Exit and the menu FAB; long names truncate without overlapping either control. On mobile, the header is at least 68px tall, providing 12px of vertical space above and below the existing 44px menu FAB without changing its fixed position. Exit and the title are vertically centered in that header; desktop and tablet retain their existing header sizing, with the FAB in the global header. The header must not show a time, location/country, Preview badge, or their loading placeholders. Preview remains clearly identified by its day/time controls below the header. Loading and loaded headers retain the same height and title position. A trip's cover photograph, its country and its date range belong to the surfaces that introduce a trip, not to the one that runs it — on a phone they cost most of the first screen, and the answer to "what do I need right now" must not begin below the fold.

Trip Mode's existing Today day hero uses the same photographic selection and failure ladder as the planner (Section 4.8), including empty or unnamed days. Its heading uses the day name, safely inferred town, or date, and says the date once. The compact Trip Mode chrome remains separate from this day card.

## 20.1 Views

```text
Trip Mode
├── Now
├── Today
├── Map
└── Trip
```

### Now

Prioritize:

- current context,
- next item,
- leave-by time when enough information exists,
- travel time,
- directions,
- weather when trustworthy/current enough,
- reservation/ticket shortcut,
- important alert.

Current/next determination should use:

- the live traveller clock or selected Preview clock defined in Section 32.1, preserving authoritative item instants,
- exact time/daypart when available,
- itinerary order,
- completed/skipped state.

Missing timing/location data must produce an honest fallback rather than fabricated precision.

Where a leave-by time exists it is stated as time remaining rather than as a clock reading, with the absolute time kept alongside it. A traveller reads the countdown and puts the phone away; a clock reading asks them to do the arithmetic first.

Contextual Tasks in Now:

- show separate **Here** and **Next** groups for tasks attached to the current and destination itinerary items,
- show every relevant task and do not repeat one itinerary item when current and next resolve to the same stop,
- keep open tasks prominent and completed tasks available in collapsed secondary content,
- show nothing when neither stop has tasks; Now offers no quick-add, and the current stop's task shortcut appears only when it has open tasks to jump to. Tasks are added from Today, Trip or the full Tasks screen.

### Today

Today opens on the day being lived, scrolled to the stop in progress rather than to the start of the day, and offers every other day of the trip without leaving Trip Mode. Reading another day never moves the traveller's own "now": no item outside the current day is ever marked as happening.

Today favours moving through the day over configuring it. Allow:

- complete / undo complete,
- skip / undo skip,
- directions,
- note/photo where supported,
- expense, logged in a sheet over Trip Mode rather than by leaving it for the Expenses page.

These actions update the actual itinerary/trip data. Reordering stops, adding stops and editing times or dayparts happen in the Itinerary Planner, which Today opens on the viewed day through a visible "Edit in planner" action.

Contextual Tasks in Today:

- every destination row provides a collapsed task disclosure with stop-prefilled quick-add,
- a collapsed **Today's tasks** section follows the itinerary and deduplicates tasks attached to the selected day, tasks attached to stops on that day, and trip-level tasks due that day,
- both destination disclosures and the daily rollup start collapsed,
- the Today header provides day-prefilled task quick-add.

### Map

The map is the view. It fills the screen it is given, with the day's route summary, stops, base and location controls carried over it rather than stacked above it.

Show where available:

- route,
- itinerary items,
- current location when permission is granted and available,
- nearby Trip Places when enough location context exists,
- daily base.

The UI must distinguish actual device location from inferred/planned context. Trip Mode remains usable if location permission is denied or live map data is unavailable.

### Trip

Provide quick access to:

- upcoming days,
- Places,
- Reservations,
- Tasks,
- Expenses,
- Notes,
- Trip Info,
- selected reservation documents.

The Trip view places a dedicated Tasks section immediately after the summary. Trip-level tasks are expanded and prominent. Completed trip-level tasks remain reopenable in collapsed secondary content. Day- and stop-specific tasks remain accessible through one collapsed **Tasks by day and place** disclosure, grouped in itinerary order. The section provides trip-prefilled quick-add and a path to the full Tasks screen; Tasks are not repeated in the generic Trip tools list.

---

# 21. Preview Trip Mode

Every planning or completed owned trip may open the real Trip Mode UI in a clearly labelled **Preview** state, regardless of In Progress / Ready status. Active trips use live Trip Mode by default. Preview never changes the trip's lifecycle or pretends a completed journey is live.

Users may select:

- trip day,
- simulated point/time of day.

The active Preview surface exposes direct controls for trip day and local time, so neither value sits behind a generic Edit action. The selected time is interpreted in that day's resolved timezone, not the device timezone used for live Trip Mode.

Preview reuses the same Now / Today / Map / Trip components and the same underlying itinerary as live Trip Mode. It does not create a sandbox/copy.

Preview should allow testing:

- Now,
- Today,
- map/route,
- travel timing,
- reservations,
- tasks,
- overall usability.

## 21.1 Live Data Rules

Do not fabricate:

- future weather,
- future traffic,
- current physical location.

Use:

- real forecast only when reliably available for the selected date,
- normal/estimated travel durations,
- the selected itinerary/day context as preview location/context.

Simulated passage of time must not automatically persist completed/skipped state.

## 21.2 Editing

Changes made explicitly in Preview update the actual itinerary.

Provide immediate Undo where practical for the action just performed.

Undo is for explicit preview edits; Preview is not a separate reversible sandbox for all trip changes.

## 21.3 Weather Context

Weather supports planning and travel across Home, Itinerary, and Trip Mode. It is contextual information, not a separate planning or disruption engine.

- Distinguish current conditions, a forecast for a named date/hour and location, and an archived forecast saved for a past trip day. An archived forecast records what was predicted, not what actually happened, and must never become an observed-weather claim in Memories.
- Prefer the relevant day's located base, then a located stop, then useful trip context. If a nearby day or trip location supplies a fallback, disclose that location rather than imply a precise forecast for an unlocated stop. Do not infer physical location from a timezone name.
- Show hourly evidence only for the date/location it describes. Browsing another day or Preview must not reuse today's conditions as that day's forecast. Dates outside the available forecast horizon have an honest unavailable state.
- Share one local-first weather service across Home, Trip, Planner, Trip Mode and Insights: memory → private IndexedDB → shared database → Open-Meteo. Fresh local evidence produces no weather HTTP request. Canonical Celsius evidence is identified by rounded location, time zone and forecast date; unit changes and overlapping trips reuse it. Trip mappings and captured archives are separate.
- Refresh current/hourly and today’s daily evidence after **1 hour**, upcoming daily forecasts after **6 hours**, and seasonal context after **30 days**, measured from original acquisition. Render dated stale evidence immediately and revalidate once on mount, focus, reconnect or visible expiry; pause automatic acquisition while hidden/offline. Coordinate concurrent consumers and tabs, retain a five-minute transient-failure cooldown, and persist successful server acquisitions for other sessions.
- Outside the provider horizon, retain forecast-unavailable states and use seasonal context in Insights; make no weather database/provider lookup until the date becomes eligible. Local seasonal persistence is independent of the general query cache’s 24-hour lifetime. Plan Score and AI review remain cache-only and existing assessments refresh when relevant evidence acquisition changes.
- Evidence age is measured from its source observation or forecast retrieval, not from when a client reloaded a cached response. Current conditions that are too old become unavailable as current; a dated forecast may remain useful with its original date, location, and forecast/archived context.
- Retain available forecasts for past trip days as archived forecasts. Do not fabricate an archive for days that were never fetched, and do not let later date/location edits relabel an old forecast as evidence for a different day or place.
- Offline/provider failure preserves useful dated cached forecasts with honest context. Routine retrieval dates are hidden; actionable offline guidance remains available, and no stale reading may be presented as current. Weather failure never hides the itinerary or triggers automatic replanning.

---

# 22. Expenses & Currency

## 22.1 Expense

Expense records represent **Actual Spend**.

Required:

- amount,
- currency.

Optional:

- title,
- category,
- date/time,
- Place,
- itinerary item,
- note.

A dated Expense stores the resolved local timezone used to assign it to a trip day. Timezone inheritance/re-resolution follows Section 32.1 and must not change merely because the app is opened from another device timezone.

Suggested categories:

- Food
- Transport
- Stay
- Activities
- Shopping
- Other

## 22.2 Budget vs Projected vs Actual

Trove must distinguish:

### Budget

Optional trip-level intended spend set by the user.

### Projected Cost

Expected cost derived only from explicit user-entered **planned cost** values in the current trip plan.

Valid MVP Projected Cost sources are:

- optional planned cost on an itinerary item, and
- optional planned cost on a Reservation, including Accommodation/Flight/Transport reservations.

Rules:

- Planned cost requires amount + ISO currency.
- If a Reservation with a planned cost is linked to an itinerary item, that Reservation planned cost is authoritative for the link and the itinerary item's planned cost is excluded from Projected Cost while the link exists.
- A separate planned purchase must be represented by a separate unlinked planned-cost source; Trove must not infer that two linked planned-cost values are separate purchases.
- Actual Expense records never feed Projected Cost.
- MVP Projected Cost must not invent AI/provider estimates.

### Actual Spend

Derived from recorded Expense records.

Rules:

- Expense records do not automatically become Projected Cost records.
- A dated expense contributes to the trip day with its date, resolved against the trip's current days. Its date decides its day: a day link stored when the expense was saved never overrides it, so an extended or moved trip still counts the expense on its day. A dated expense outside the trip's days counts only toward the trip total.
- Undated/trip-level expenses contribute to overall Actual Spend but not to a specific day's total. Adding an expense during the trip suggests today's date (or the day being viewed), so a quick entry lands on a day.
- Budget, Projected Cost, and Actual Spend remain technically and visually distinct.

Support trip-level and per-day views where the underlying data supports them. The Expenses page reads as one page rather than tabs: the spend summary and budget pace, each day's spending, where the money went (categories, then currencies and places when they say something), and the ledger by day. Choosing a day, category, currency or place narrows the ledger to it.

## 22.3 Multi-Currency

Always preserve:

- original amount,
- original ISO currency.

Optionally show an approximate converted home-currency value together with the exchange-rate source/reference. Keep rate dates and acquisition timestamps internally; show a plain-language warning when rates may have changed enough to affect an exchange decision, without routine date labels.

Conversion/display values must never overwrite the original amount/currency.

## 22.4 Future Smart Cost Forecasting

Future feature:

Automatically estimate trip and daily cost ranges using itinerary/destination data.

Do not implement in the initial release.

---

# 23. Tasks

Tasks may attach to:

- trip,
- day,
- itinerary item.

User-facing attachment choices are:

- **Entire trip**,
- **Specific day**, followed by a trip-date selector,
- **Specific place**, followed by itinerary stops grouped by day in itinerary order.

Specific place means a specific itinerary stop, including label-only and custom-location stops. Repeated visits remain distinct and display their planned date/time for disambiguation. Unscheduled stops remain available in an **Unscheduled** group.

Minimum:

- task label.

Optional:

- due date/time,
- note,
- completed state.

A Task due date/time inherits timezone from its attachment context in this order: itinerary item, trip day, then trip reference timezone. The resolved due timezone is persisted with the dated Task and is re-resolved only when the user changes the due date/time or its attached day/item context.

Task Templates are part of the MVP under global Tools and may populate reusable trip tasks without turning Trove into a generic task manager.

Trip Mode supports quick creation and complete/reopen only. Editing and deletion remain on the full Tasks screen. Trip Mode loads the trip's task response once per shell, updates completion optimistically, rolls back failed completion changes with a retry message, and uses the existing offline mutation queue. Task-loading failure must not hide itinerary or other Trip Mode content. Preview uses the same task behavior and underlying data as live Trip Mode.

---

# 24. Notes

Notes are contextual.

Possible contexts:

- day,
- owned Custom Place or the user's Saved/Trip Place relationship,
- itinerary item,
- reservation.

The trip itself has a Description for its purpose and framing, not a second trip-level Notes field. Practical trip-wide reference information belongs in Trip Info. Notes on shared provider-backed Places must remain private relationship content, never shared canonical Place data. Day and scheduled-item notes are included only in an explicitly enabled itinerary link under Section 8.2.

Do not build a generic global Notes application.

---

# 25. Trip Info

Trip Info stores repeatedly needed reference information.

Examples:

- Wi-Fi,
- hotel instructions,
- rental car plate,
- local contact,
- emergency contact,
- booking reference.

Flexible fields:

- label,
- value,
- optional category,
- optional note,
- optional link,
- pinned state.

Pinned Trip Info should surface in Trip Overview and Trip Mode.

---

# 26. Tools

Current Tools:

- Currency
- Task Templates

No global Notes tool.

## 26.1 Travel Wallet — Deferred

Potential documents:

- passport,
- visa,
- insurance,
- ticket,
- flight confirmation,
- booking document.

Travel Wallet is explicitly outside the current baseline. A separate passport/visa/insurance document library requires a future scoped product and security decision; it is not an optional implementation choice within another task.

Reservation attachments remain in scope under Section 19.1, including explicit selection for offline use under Section 28. These do not depend on or imply a global Wallet.

Core planning, Trip Mode, offline travel, and Memories must not depend on Travel Wallet.

---

# 27. Notifications

Notifications should be:

- contextual,
- actionable,
- low-frequency.

The MVP must support these triggers when notifications are enabled and the required source data exists:

- incomplete Task with a due date/time,
- upcoming Reservation with a date/time,
- leave-by reminder when a timed itinerary item and sufficiently reliable route duration are available.

Additional MVP triggers may include:

- upcoming trip,
- current/forecast weather that could affect an immediate planned action when reliable data exists,
- known timing issue,
- a minimal invitation to revisit post-trip Memories, without soliciting an Experience Rating.

Do not add:

- streaks,
- re-engagement nags,
- random promotional notifications.

Core functionality must remain available even if notifications are disabled/unavailable.

Notification permission should be requested contextually after user intent/usefulness is established, not automatically during first-run onboarding.

### Delivery and Event Validity

- Required reminders must support delivery while the Trove page/PWA is closed on supported platforms, with permission granted and connectivity available. Foreground polling alone does not satisfy this requirement. Platform restrictions, delivery delays, and offline devices mean exact-time delivery and offline alarms are not guaranteed.
- Provide in-app notifications plus optional browser/PWA delivery, global controls, and per-trip mute. Denial or lack of background support is visible in notification settings and leaves the in-app experience usable.
- Use the underlying event's persisted timezone/instant, not the receiving device's timezone. The live Trip Mode clock exception does not silently retime Task or Reservation reminders.
- Revalidate an event before dispatch: completed Tasks, removed/cancelled events, completed/skipped stops, muted trips, and events no longer actionable must not produce reminders. Schedule edits replace the obsolete reminder; reconnecting must not deliver a backlog of expired alarms.
- Deduplicate each event reminder across retries. A material event change may produce a replacement reminder, not repeated messages for unchanged data.
- Use known event and route evidence. Background delivery is not authorization for unbounded provider polling, live traffic monitoring, or automatic replanning.

Advanced disruption monitoring, traffic-aware replanning, weather-driven replanning, live flight monitoring, and broader travel intelligence remain future features.

---

# 28. Offline Requirements

Offline support is core.

## 28.1 Guaranteed Offline Experience

After successful preparation for offline use, Trove must preserve the following supported travel information. Merely visiting one trip screen does not guarantee the full trip is prepared:

- Trip Mode shell and core Now/Today/Trip content,
- the **entire trip itinerary from start date through end date**,
- Trip Places and understandable Place context,
- reservation/accommodation information,
- Tasks,
- contextual Notes,
- pinned/relevant Trip Info,
- expense entry and previously loaded Expense data,
- queued Memories/photos,
- cached currency rates,
- previously fetched route information where provider terms permit,
- reservation documents explicitly selected and successfully downloaded for offline use (Plus, Section 42).

Every item above except selected documents is guaranteed on every plan. A plan never removes a traveller's offline access to their own itinerary.

Provider-derived cached data must follow the provider/freshness rules in Section 11.7.

Critical itinerary/place information must remain understandable without live map tiles or fresh provider calls.

Preparation must report incomplete or failed downloads and unavailable local storage; it cannot claim Ready when the required payload is missing. Local copies are device-specific and may be removed by browser/OS storage clearing. Re-check availability rather than treating a past successful preparation as a permanent guarantee.

## 28.2 Offline Editing & Sync Contract

Supported offline edits persist locally immediately.

The sync system must:

- maintain a durable pending queue,
- show pending/failed sync state without blocking normal travel use,
- retry automatically when connectivity returns,
- make mutation retries idempotent so they do not create duplicate records/actions,
- reconcile safe/non-overlapping changes automatically,
- surface genuinely ambiguous conflicts through a clear non-destructive resolution path,
- keep failed operations visible/retryable rather than silently dropping them,
- preserve queued changes across ordinary app/PWA reloads.

The offline write contract is:

| Domain      | Supported offline writes                                                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Itinerary   | Create label-only items or use already available Trip Places; complete/skip and undo; reorder/move; edit local timing/daypart/duration and item notes; delete/unschedule. |
| Day context | Edit day name and note; move/swap planning contents between existing days without retiming real-world records.                                                            |
| Tasks       | Create, edit, complete/reopen, and delete within the prepared trip.                                                                                                       |
| Expenses    | Create, edit, and delete while preserving original amount/currency and dated context.                                                                                     |
| Trip Info   | Create, edit, and delete.                                                                                                                                                 |
| Memories    | Capture note-only or photo Memories, queue media upload, and delete/cancel queued captures without uploading them later.                                                  |

Offline support does not imply provider search/grounding, AI generation or Apply, new routing, reservation editing/document download, public-share changes, or trip creation/date-range changes/deletion. Those require connectivity; cached reads remain available. Other contextual notes are readable when prepared, but write support is limited to the domains above. Post-trip Memory curation beyond capture/deletion requires connectivity.

Synchronization requires a valid server session; loss of authorization pauses the queue without losing local work or leaking it to another account. If the cloud trip has been deleted, do not recreate it by replaying queued edits. Explain the conflict and require an explicit decision before discarding pending work.

## 28.3 Offline Maps & Provider Data

Full offline map/navigation and turn-by-turn navigation are not required in v1.

Loss of map tiles/provider connectivity must not hide the itinerary or critical location text.

Cached weather/routes/currency/provider data must not be presented as current when stale.

## 28.4 Ready Offline

Provide trip offline-readiness state based on the supported categories actually prepared for the **entire trip date range**, not only the current day.

Possible categories include:

- Itinerary
- Places/context
- Reservations/accommodation
- Important selected documents
- Tasks/Notes/Trip Info
- Expenses
- Currency/route context where supported

The minimum Trove-owned payload required for **Ready** is:

- trip identity/dates and required trip metadata,
- every itinerary day and itinerary item for the full trip date range,
- Trip Place identity plus permitted location/display context needed to understand those items,
- applicable Daily Base/Accommodation context,
- travel-critical Reservations, Tasks, Notes, and pinned Trip Info included in the offline contract,
- previously loaded Expense records for the trip plus the ability to queue new Expense entries.

Selected documents are required only when the user has explicitly selected them for offline use. Provider-derived route/weather/currency/place enrichment may affect freshness (`Stale`) but must not make otherwise complete Trove-owned itinerary data disappear.

Readiness must support:

- Ready,
- Partial,
- Stale,
- Error/not ready states where applicable,
- last successful preparation/refresh time,
- manual Refresh Offline Data,
- removal of the local offline copy without deleting cloud data.

A Ready indicator must not claim data is current when provider-cached content is stale.

---

# 29. Plan Score

Plan Score answers: **Is this itinerary realistic, efficient, comfortable, enjoyable, and a good use of the traveller's time?** It provides a canonical **0–100** assessment per day and for the overall trip when enough evidence exists. It evaluates a plan, not a promise of enjoyment or the traveller's later Experience Rating.

Scoring and explanations are deterministic and advisory. They do not require an LLM and never automatically edit an itinerary. AI drafts and ordinary trips use the same evaluator. The approved redesign below replaces the previous logistics-heavy rubric; implementation and delivery status remain in Linear rather than changing this contract to match shipped behavior.

## 29.1 Daily Categories and Calibration

Expose at most these five daily categories. Each has a 0–100 score when evaluable, or an explicit **unknown** / **not applicable** state. Internal weights and formulas are versioned product calibration, not normal user-facing UI.

| Category                 | Base weight | Evaluation                                                                                                                             |
| ------------------------ | ----------: | -------------------------------------------------------------------------------------------------------------------------------------- |
| Feasibility & Resilience |         35% | Whether the whole schedule works, including operating hours, durations, reservations, connections, buffers, and sensitivity to delays. |
| Route & Time Efficiency  |         20% | Local travel burden, selected transport mode, geographic clustering, unnecessary movement, and demonstrably avoidable travel.          |
| Pace & Comfort           |         20% | Preference-aware activity/transport load, walking, downtime, stop fragmentation, and accumulated fatigue.                              |
| Experience Quality       |         15% | Interest fit, distinctive value for time, date/time suitability, and supporting public-rating evidence.                                |
| Plan Composition         |         10% | Coherent flow, purposeful variety, area use, and relevant opportunities within available time.                                         |

The day score is the weighted mean of supported applicable categories, followed by feasibility caps. At each weighted aggregation boundary use nominal weight × evaluated coverage, then renormalize. Coverage must not be applied twice within the same boundary; sparse provider evidence contributes proportionately without becoming a quality penalty or a perfect contribution, while detail only the traveller can add counts low (29.2). Renormalize unavailable/inapplicable weights rather than inserting zero. Missing evidence affects coverage/confidence under 29.2. A sparse category must not claim complete coverage because a single signal is known.

Assign each underlying problem one primary category. Other categories may explain consequences but must not deduct again for the same event. For example, a missed reservation belongs to feasibility; general walking load remains a distinct comfort concern. A feasibility cap bounds the result, rather than being an additional additive deduction.

### Feasibility & Resilience

Evaluate the complete ordered schedule by propagating earliest/latest workable times. Independently workable adjacent pairs are insufficient if they cannot all work together. Respect exact commitments, flexible estimates, dayparts, visit durations, operating windows, available time, and required travel. Assess intrinsic block timing separately from transitions: unknown inbound movement cannot erase a block’s own timing, duration, availability, or independently verified conflict. Apply opening-hour checks only to venue activities. Do not automatically reorder the plan.

Use instants and the relevant location's timezone for cross-day journeys, overnight opening windows, date changes, and daylight-saving transitions. A reservation linked to an itinerary item represents one commitment, not two conflicting copies. Consider standalone timed reservations as well as linked ones. An unknown arrival time remains unknown rather than a zero-duration journey.

Start at 100 and apply each distinct known conflict's highest deduction:

- **50** for a hard conflict: overlapping verified fixed commitments, a visit entirely outside verified applicable hours, or required arrival more than 30 minutes after a fixed start;
- **25** for a material conflict: arrival 1–30 minutes late, a visit partially outside applicable hours, or an unsatisfiable movable daypart;
- **10** for a tight but possible transition with less than 15 minutes of remaining buffer.

Clamp category scores to 0–100. Evaluate flexible dayparts at their best feasible placement across the complete schedule; Anytime alone constrains nothing. A movable daypart remains a material scheduling conflict, however large the shortfall, unless an independent verified closure makes the visit impossible.

The final daily score is capped at **59** for one verified hard conflict, **39** for multiple independent verified hard conflicts, or **74** for a material conflict when no harder cap applies. High ratings cannot rescue a known unworkable day. Estimated durations, generic preparation buffers, seasonal tendencies, and uncertain hours may support qualified risks, but cannot establish a verified hard conflict or hard cap.

Flight distance is never penalized. Airport access, preparation, connections, occupied travel time, and arrival scheduling matter. Long-distance flight/train/ferry travel is logistics and comfort evidence, not local route burden.

### Route & Time Efficiency

Required movement comes from itinerary topology. A single stop without a configured origin/base or other required movement has no applicable route assessment. An unresolved configured base or required inter-stop leg remains unknown; never bypass an unlocated stop, invent travel or substitute zero minutes.

An unrouted local leg between two located stops is **estimated** from straight-line distance and its own travel mode, scaled by the trip's routed legs of that mode when it has at least two (initial model: drive 8 minutes plus 2.2 minutes per km to 10 km, then 1.2 minutes per km; walk 17 minutes per km; transit 12 minutes plus 2.5 minutes per km). A leg longer than 150 km, a long-distance leg, or one with an unlocated end stays unknown. Estimated legs support burden, load and transitions as estimated evidence: they may qualify a risk but never verify a conflict or a cap, and scoring still makes no provider request.

Combine local travel burden and avoidable movement at **60/40** within the category, renormalized when a signal is unknown. Burden includes base-to-item, inter-item, and return-to-base local legs according to the itinerary's established routing semantics.

Avoidable movement compares the planned order with the best order of the same stops, with the day's Stay fixed at both ends (or the first and last stops when there is no Stay). Booked stops and stops at a time the traveller chose keep their place; stops with an estimated time or a daypart may move, up to eight movable stops. Only the planned chain is routed, so every alternative is estimated from straight-line distance scaled by the day's own routed pace, and the result is **estimated** evidence. It makes no provider request. A long-distance leg, or an unrouted leg between located stops, leaves the signal unknown. A stop with no location sits out, so the located stops around it are still compared and it cannot hide their order; a comparison it leaves impossible counts as missing detail (29.2, rubric version 11). Suggest a reorder only when it cuts the planned travel by more than 10% **and** by at least 10 minutes. Introducing this comparison is rubric version 8.

| Known local travel minutes | Burden score |
| -------------------------- | -----------: |
| 0–60                       |          100 |
| More than 60–120           |           85 |
| More than 120–180          |           70 |
| More than 180–240          |           50 |
| More than 240              |           30 |

Zero travel is evaluable only when all required local segments are actually known to total zero. Partial routes cannot masquerade as a complete low-burden day: a known or estimated subtotal counts only when it already proves more than the lightest band. A day containing only long-distance transport has no local travel burden. With fewer than two movable stops, or stops all within about 0.5 km, there is no other order to compare, so avoidable movement does not apply.

Compare alternative orders only when already available, comparable routes establish an improvement compatible with fixed commitments and opening windows. The initial planned/best-known duration ratios score **100/80/60/40/20** at **≤1.10 / ≤1.25 / ≤1.50 / ≤2.00 / >2.00**. Having only the planned route does not establish optimality. Never acquire a route matrix for scoring.

Geographic clustering may provide a labeled estimate from permitted coordinates; it cannot claim road/transit time savings or prove a connection impossible. Keep estimated clustering separate from validated route comparisons. Do not propose a mode change unless available evidence supports that alternative.

### Pace & Comfort

Assess the known activity/transport subtotal even when total load is incomplete, using the same pace targets/interpolation and qualifying it as partial. Load coverage is the proportion of known applicable duration and leg observations; linked journeys count once and unknown required observations remain in the denominator. Missing provider data causes no quality deduction or arbitrary cap. A stop the traveller left without a length or a location counts as missing detail (29.2), never as zero load, and never lifts comfort above what the known load already proves.

Initial active-load targets are **6/8/10 hours** for relaxed/balanced/packed travel, constrained by known available time. These are comfort targets, not invented opening hours or exact daily start times.

Calculate load from activity duration and transport effort. Initial transport multipliers are **1.25 walking**, **1.0 driving**, **0.75 local transit**, and **0.5 seated long-distance travel**. Unknown activity intensity uses a neutral weight with reduced confidence. Do not count the same journey as both an activity and a transport leg. A travel leg's distance alone does not add fatigue.

Score load continuously: **100** at or below the target, **70** at 1.25 times the target, **40** at 1.5 times, and **0** at twice the target; interpolate between anchors and clamp. An unknown required duration does not become zero: score known activity/transport load provisionally and qualify the incomplete subtotal. An unstated visit length is estimated first from the traveller's own timing (the gap to the next timed start, less its travel and a 15-minute transition buffer), then from the reviewed typical length for the kind of place. Inferred lengths are estimated evidence: they count toward load coverage and timing, but only stated lengths complete a day's load or carry fatigue recovery, and they never prove an overload. A proven lower-bound overload supports a concern without requiring the full load.

Also consider continuous activity blocks, known walking distance, stop fragmentation, natural free intervals, and recovery. Occupied transport is not free time. Neither meal stops nor explicit break stops are required. Carry incoming fatigue into the day using 29.3; a rest day can reduce fatigue without filling its itinerary.

### Experience Quality

Initial internal subweights are **35% date/time suitability**, **25% time allocation**, **25% interest fit**, and **15% public-rating signal**. Unavailable provider signals remain unknown; a stop with no location, time or length counts as missing detail (29.2) in the signals it blocks. Ratings alone must not support a confident claim that a place suits the traveller. Logistics places (airports, stations, stays) are travel, not visits, and are not judged here.

Date/time suitability compares each visit's time (an exact start, or a daypart evaluated best-case) with reviewed windows for its kind of place: meals at meal times, cafés by day, bars and nightlife in the evening, markets and sightseeing in daytime, and outdoor places within locally calculated daylight. Places whose timing is really about access (museums, shops, places of worship) defer to known opening hours in Feasibility and use a daytime window only when hours are unknown. On a public holiday, a holiday-sensitive stop (markets, shops, museums) without date-specific hours is a half-strength risk. Time allocation asks whether each visit gets at least the reviewed minimum for its kind, from a stated duration or the traveller's own timing; a typical length never confirms itself. The reviewed place-kind tables (visit lengths, time windows, interest themes) are versioned product calibration.

Interpolate rating scores across these initial anchors: rating **0/3/3.5/4/4.5/5** maps to **40/55/70/85/100/100**. Review count affects evidence strength using **n / (n + 50)**, not a popularity bonus or an automatic quality penalty. Missing counts reduce rating confidence; missing ratings exclude that signal. Unrated Places and Custom Places with a location are not inherently inferior; a stop with no location counts as missing detail (29.2).

Date/time suitability includes time of day, weekday/weekend, public holidays, peak/shoulder/off-season patterns, seasonal access/closures, scenery/activities, daylight, weather, and crowding only where applicable reliable evidence exists. There is no blanket weekend, rain-season, or off-season deduction. Forecasts apply only within their valid date/location horizon; seasonal patterns are not exact forecasts. Calculate daylight locally from permitted coordinates and dates.

### Plan Composition and Destination Utilization

Evaluate coherent flow and purposeful variety at **50/50**. Coherent flow is the plan's own time order, from exact starts or dayparts; geographic flow belongs to Route & Time Efficiency, and a single stop has no flow to judge. Purposeful variety is the mix of kinds of experience among the day's visits: an Explore day expects a mix, an unspecified intent weighs repetition gently, and Focused, Rest and Transit days are not assessed for variety. Use of available opportunities needs sourced evidence about an area's opportunities, which Trove does not hold, so it is not part of the rubric until it does. Labels, selection and broad destination guidance do not prove venue quality.

Daily utilization asks: **Given this area, date, season, traveller interests, and available time, are these strong choices?** Trip utilization asks the corresponding question across the trip's destinations, geography, dates, duration, and available time. Complementary days may collectively satisfy interests rather than repeating all themes every day.

Lower utilization only for a demonstrable relevant opportunity gap or avoidable poor use of available time. Recommendations without enough feasibility evidence remain advisory. Irrelevant famous attractions are excluded, not a checklist the traveller must complete. More stops or less downtime do not inherently improve composition. Must Go coverage belongs within trip destination utilization, not a sixth category or separate bonus. A trip with no Must Go places has nothing yet to check its destination use against: that is missing detail the traveller can add, so the component shows the missing-detail value with a prompt to mark Must Go places (rubric version 12). Better-alternative suggestions are recommendation outputs, not another weighted factor.

## 29.2 Quality, Coverage, and Confidence

Quality measures the assessed plan. **Coverage/completeness** measures how much applicable evidence was evaluated. **Confidence** measures reliability of that evidence. They are separate 0–100 concepts; missing or uncertain provider data reduces coverage/confidence, not quality. Detail only the traveller can add is the exception below.

Track coverage at signal level using versioned applicable signal weights, then aggregate through category weights. Unknown signals remain in the applicable denominator; genuinely inapplicable signals are removed. A signal Trove has no evidence source for yet (day and area utilization) is not part of the rubric until one exists, so it neither enters the denominator nor caps a category below its publish threshold; removing such signals is rubric version 9. Rubric version 10 adds itinerary-native estimates (legs, visit lengths, place-kind timing), destination context for holiday suitability and seasonal fit, and the coverage-only category threshold below. Signal, category, day-quality, and trip-component quality contributions use nominal weight × evaluated coverage, renormalized over supported evidence. Unknown provider evidence contributes neither zero nor perfect quality. Repeated evidence references do not increase confidence merely by being copied.

**Missing traveller detail (rubric version 11, contract 8).** Detail only the traveller can add is assessed, not unknown. It covers a stop's **location**: a Google Place counts as located even when its cached snapshot has lapsed, and so does a Custom Place on the map; a label, or a Custom Place with no position, does not. It also covers a stop's **time**, where a daypart is half a time, and its **length**. Each such gap counts at a fixed missing-detail value of **78** in every signal it blocks, adds to coverage, and carries estimated reliability. Provider gaps (unpublished hours, missing ratings, outages, weather) stay unknown. Missing detail never lifts a score above what known conflicts, travel or load already prove, and a stop of unknown kind is never assumed to be indoors. Calibration: a day whose stops, beyond one timed anchor, have no location and no time scores in the low 80s; adding a location or a time never lowers a day that it reveals no problem in. The aim is to encourage planning with real places and times, never to require them.

Initial reliability values are **100** for explicit user-owned evidence or fresh authoritative evidence, **75** for current permitted cached evidence, **50** for estimates/dayparts/default assumptions, and **25** for stale evidence only where it is still permitted and safe to qualify. Internal reliability is the evidence-reliability mean within a signal, then the evaluated signal/category-weighted mean. Published confidence equals `aggregated reliability × applicable coverage / 100`, applying coverage once at the reported scope. Keep reliability separate when aggregating broader scopes. Rating evidence additionally reflects review-count strength. Expired or unusable evidence is unknown, not confidently stale.

An AI-estimated exact start or duration remains movable/estimated until the traveller edits that value; Apply does not promote its provenance. Explicitly selected interests are stronger evidence than inferred ones. Merely choosing a Place does not establish all of the traveller's interests.

Show a daily number when supported scoring evidence exists and at least one meaningful basis is present: a usable timed interval or daypart with a stated or estimated duration (29.1 Pace), disclosed as estimated when inferred; known durations for all scheduled activities; a proven timing conflict or lower-bound overload; or an explicit Rest day with sufficient availability and commitment evidence. Duration-only days may score provisionally from known activity load. No blanket coverage or core-factor gate applies. Empty or effectively unspecified plans remain unscored and request useful timing/duration information, naming the stops that lack a location or a time. Verified actionable conflicts remain visible without a number.

Show a trip number when at least one day qualifies, using supported intrinsic daily scores and trip components. Keep every applicable day in coverage reporting. Use known availability consistently for weighting, or equal day weights when any applicable availability is unknown; available-time weighting does not determine eligibility. No scorable days means no trip number, even if Must Go coverage is known.

Shared assessment states are **available**, **provisional**, and **unavailable**. A publishable assessment is provisional when applicable evidence coverage is below 80%, confidence is below 60%, required travel remains unknown, any stop is missing detail (its number moves once the detail is added), any category or component was filled (below), or (for a trip) any day remains unscored. **Every category and component carries a number (rubric version 12).** One with at least **40%** of its weight assessed from known or estimated evidence stands on that evidence. Below that it would rest on one minor signal, so its unassessed share counts at the missing-detail value, the same rule as missing traveller detail: a row with no evidence shows 78. The filled share adds no reliability, so such a number always reads as an estimate. A category that does not apply (route on a one-stop day, experience on a rest or transit day) has no number and is not weighted. Reliability qualifies a published number rather than hiding it: a number with coverage below 80% or reliability below 75 is presented as an estimate (29.4). Supported problems remain visible regardless of numeric visibility. Missing information is explained only when it matters, with a specific repair action where possible.

The numeric score is canonical; optional verdict bands are presentation only. Use unrounded intermediate values and round displayed scores half-up to whole numbers. Identical versioned inputs and evidence must produce identical results.

## 29.3 Overall Trip Score and Accumulated Fatigue

The trip score considers daily quality, destination use, variety, seasonal opportunities, sustained load, and unusually weak days. It is not merely an average of the displayed day scores.

Seasonal fit compares each assessed day's outdoor visit time with the typical conditions for its area and month (29.7): **100**, less up to **40 × outdoor share** as the typical wet-day share rises from 30% to 70%, up to **20 × midday outdoor share** as typical highs rise from 30 °C to 35 °C, and up to **20 × outdoor share** as typical highs fall from 10 °C to 0 °C. Indoor plans suit any season, so there is no blanket rain-season deduction. A day without a cached norm is unknown; a day without visits does not apply. Typical conditions are a pattern, estimated evidence, never a forecast.

`Trip = weighted(65% daily quality, 15% destination utilization, 10% variety/coverage, 10% seasonal fit) − fatigue adjustment − weak-day adjustment`

Renormalize unknown/inapplicable components rather than substituting zero. Daily quality is the available-time- and evaluated-coverage-weighted mean of scorable **intrinsic** daily scores (including feasibility caps), before incoming fatigue. Use equal day weights when the applicable available-time information is incomplete. Displayed daily scores include incoming fatigue; using intrinsic scores here prevents charging that incoming fatigue twice.

For known load ratios, propagate debt chronologically, starting at zero:

`debtNext = clamp(0.5 × debt + max(0, loadRatio − 0.9) − 0.5 × max(0, 0.7 − loadRatio), 0, 1)`

An unknown day does not count as recovery: carry prior debt without decay and reduce fatigue confidence. Only complete load evidence permits recovery. With partial load use `max(previousDebt, debtNext(knownLowerBound))`: carry existing debt and increase it only where known load proves an increase. An explicit rest day is recovery only to the extent known commitments and available time support it. Incoming debt reduces daily Pace & Comfort by **20 × debt** points; the trip fatigue adjustment is **15 × mean incoming debt** over assessed days. Both remain bounded and explained as planning estimates rather than medical claims.

The weak-day adjustment is **min(10, 0.2 × max(0, dailyMean − lowerQuintileScore))**. Use the nearest-rank 20th percentile of scorable intrinsic day scores (ascending rank `ceil(0.2 × count)`, minimum one), so small trips have deterministic behavior too.

Any verified hard-conflict day caps the trip at **84**. Hard conflicts affecting at least **20% of assessed days**, or an indispensable inter-destination connection, cap it at **69**. Verified conflicts still constrain an otherwise publishable trip assessment when their day lacks enough evidence for its own number. Unknown days do not dilute the conflict proportion. Clamp the final trip score to 0–100.

## 29.4 Traveller Presentation

On the planner's day cover, the compact score stays in the upper right, on an opaque surface with theme-invariant foreground and ring contrast. The badge shows only the numeric ring and a short qualitative label (Excellent, Strong, Good, Fair, Needs work), without a supporting comment or count. Photo brightness never determines its readability; long or enlarged text may wrap and grow the cover rather than overlap. The score remains an advisory control that opens its breakdown and detailed advice.

Use one shared score summary in two levels. By default show only the score as a compact ring, a restrained verdict band (90–100 Excellent plan, 80–89 Strong plan, 70–79 Good plan, 60–69 Needs refinement, 0–59 Needs attention), and at most one muted supporting line with the assessed-day count for partial trips and how many problems are worth a look. An expanded breakdown on request shows all five daily categories or all four trip components as compact horizontal bars with aligned labels and numbers. A number resting partly on estimates shows as approximate (≈), with one footnote for the breakdown. A row filled at the missing-detail value adds one short line saying what to add, for example marking Must Go places. A row that does not apply says so, without a bar. A withheld day or trip shows no breakdown; every verified problem with its suggested action; what is working; and, for a provisional number, one concise explanation of its assessment basis and limitations, such as “Based on planned activity time; travel time hasn’t been assessed.”

Prioritize problems by consequence and deduplicate them by underlying issue. Avoid generic evidence statements, repeated unknown-category messages, normal coverage/confidence percentages, assessment/cache timestamps, and zero adjustments. Diagnostics remain internal. Name the stops that lack a location or a time: at most one "stops without a location" and one "stops without a time or length" entry per day, after real problems, each opening the stop's editor. They are suggestions, never requirements, and a linked Google Place is never asked to be linked again. Beyond those stops, a location action is appropriate only when an unresolved endpoint prevents checking access to a linked timed reservation or structured departure. Unknown arrival details may offer a transfer-edit action. Ordinary location-linking controls remain outside scoring. Specific consequential missing information links to existing item/reservation editors; scoring never launches acquisition or automatically changes the itinerary.

Travel advice that does not change the score (forecast weather, walking effort, and general holiday and typical-conditions context) belongs in Insights (29.7), not in the Plan Score card. The scored consequences of holidays and typical conditions (holiday-hours risk, seasonal fit) appear in Plan Score. AI review shows one consolidated trip assessment; daily scores remain in the itinerary. Preserve localization, semantic controls, keyboard access, reduced motion, and mobile layouts. Plan Score remains advisory in Preview, not a required readiness gate.

Return stable reason codes, localization keys, affected item/day references, severity, and suggested actions. Explain score changes using changed inputs, evidence, or rubric; never compare incompatible assessments as the same measurement. Do not persist expired raw provider values in explanation parameters or historical comparisons.

No suggestion silently adds, replaces, removes, or reorders anything. Replace preserves compatible item metadata; incompatible linked data requires review. Add identifies its target day/position or Unscheduled location and requires confirmation. Deterministic suggestions may prefill an editable field when requested or when adding a Place at a chosen Planner position, and only when supported by evidence; Save remains the mutation boundary.

Activity suggestions, including **Fill a gap** and rainy-day alternatives, are a Plus feature (Section 42). They exclude already scheduled Places and accommodation used anywhere in the trip: the default Stay, stay ranges, day endpoints, and accommodation bookings, including ambiguous bookings. A separately selected attraction or restaurant at an accommodation remains eligible through its distinct Place identity; a hotel chosen only as a visit is not excluded by its category alone.

## 29.5 Shared Evidence, Recalculation, and Boundaries

**Scoring never makes a provider request**, directly or through a cache service that refreshes on a miss. Opening/retrying a score, itinerary edits, expiry, missing routes, and cold caches must all result in zero external requests from scoring.

The shared lifecycle is: **normal itinerary acquisition → normalization and permitted storage/reuse → read-only scoring**. Normal route rendering, weather display, opened rich Place details, and AI generation acquire evidence for their own product purposes. Scoring consumes it; it never acquires a route matrix, nearby-place search, weather forecast, or richer Place response to fill a scoring gap.

Rich Place details show rating/review count and applicable hours from one response. Include these fields in existing rich AI responses too, without widening identity/location-only masks. Dedupe concurrent requests and repeated Places across days. Provider failures must not block manual planning.

The evaluator accepts normalized evidence and read-only repositories; it cannot import provider factories or refresh-on-miss services. Evidence carries provenance, original acquisition time, applicable dates/location, attribution, and field-specific expiry. Explicit Saved Place and Trip Place selections request identity, coordinates, types, ratings, review counts, operating hours, website, phone, price level and up to three photo references with attribution together in at most one rich Details acquisition, persisting both dated location and rich evidence snapshots. Existing rich AI Text Search responses include the same app-used metadata, stored only for the confidently matched Place after its canonical reference exists; they do not require a subsequent Details request merely to supply photos or contact information. Sufficient fresh evidence is reused, including AI Text Search results; concurrent requests deduplicate. Autocomplete, decorative surfaces and routing-only lookups retain lightweight paths. Assemble fields independently without letting absent rich identity fields erase valid location evidence. Necessary Google place evidence and route measurements use the accepted 30-day bounded cache policy; richer fields can change the provider billing tier even in one request. This application policy is not a claim of blanket provider retention permission. Date-specific hours apply only to their stated dates; weather keeps its existing shorter freshness limits. Expired/unavailable evidence becomes unknown. Expired raw place evidence is removed by scheduled maintenance. Reuse never renews original age. Stored scores must not become raw evidence caches.

Fingerprint every scoring input: itinerary/order/times/places/reservations/routes, trip preferences, day intent/availability, destinations/dates, evidence revisions, and rubric versions. Changes invalidate affected days and all subsequent fatigue state as well as the trip result. Keep computation and evidence freshness separate: `recomputeAfter` is a cache-only local recheck, bounded by the earliest relevant evidence deadline and a **24-hour maximum**; `evidenceExpiresAt` retains the independently acquired evidence deadline. A computed recheck never shortens or renews the provider cache lifetime. Expiry triggers cache-only recomputation, never acquisition; qualify a dated assessment or withhold its number when current evidence is insufficient.

AI review reuses a compatible, current assessment. A stale/incompatible retained draft recomputes automatically from existing caches without provider acquisition or generation, including when it is already expired on opening. Apply preserves original assessment age and evidence timestamps; retained draft semantics survive in a nullable canonical itinerary-item block type, while legacy items remain unspecified without structured proof. Regeneration acquires evidence only within the ordinary generation cap. Apply preserves original timestamps and reuses a score only for equivalent scoring inputs. Once Apply succeeds, navigation starts immediately while one canonical cache-only trip assessment begins in the background and is shared by the destination view. An existing day or Preview view initiates the same assessment on first opening; readiness, acquisition, synchronization, expiry, reconnect, and focus events coalesce in-flight reads but may retry on a later eligible event. Show an updating state during automatic work, retain a still-current number during background refresh, and offer manual retry only after recovery fails. Do not turn a derived score back into normalized evidence.

The v7 shared API/types contract includes stable assessment-basis and limitation codes, versioned category outcomes, trip components, caps, coverage/confidence, reason codes, and original evidence timestamps. Version evaluator and payload changes together; incompatible legacy assessments are ignored. Keep weights and raw evidence out of product responses.

Plan Score remains independent of lifecycle, manual Ready status, Trip Mode/Preview availability, and Experience Rating. Retain the administrative score-disable control independently from provider availability. Re-enabling evaluates existing trips directly; disabled/null client responses recheck on the next eligible mount/focus with deduplication. Do not introduce traffic-aware replanning, disruption intelligence, or Smart Cost Forecasting as dependencies.

## 29.6 Traveller Intent

Store optional **trip-level** interests and relaxed/balanced/packed pace, editable for manual and AI-created trips. Default pace to balanced with disclosed estimated provenance; do not fabricate interests. Preserve explicit AI-request preferences on Apply. Use a controlled interest taxonomy with localized labels, retaining unmatched free text without claiming deterministic matches. No Profile inheritance or onboarding questionnaire is required by this change.

A day may optionally declare **Explore, Focused, Rest, or Transit** intent and a local availability window. Missing intent remains unknown; infer Transit only from structured journey evidence. These controls belong in contextual day configuration, not mandatory creation. Generic structured transport departure/arrival instants and zones support non-flight journeys; reuse existing authoritative flight fields and never invent missing arrival times.

Calibration is an initial reproducible product judgment, not a scientifically measured prediction of enjoyment. Changes require an explicit versioned contract update and regression evidence covering realistic scenarios, missing evidence, preference changes, and provider-cost invariants.

## 29.7 Insights and Trip Context

Plan Score answers **"How good is the plan?"** Insights answers **"What should the traveller know or consider?"** They are separate surfaces, and the Insights card never changes a score. The Insights card is a Plus feature (Section 42); Plan Score itself, its breakdown and its advice are available on every plan.

Insights draws only on provider-backed or already-computed data; Trove authors no destination catalogue. Atlas (Section 40) presents open-licensed guides and computed patterns; it does not change this. Public holidays come from the open `date-holidays` dataset, read locally, placed on a day by its time zone and the trip's countries, and labelled _expected_ where the date depends on a moon sighting. Typical conditions come from Open-Meteo's historical archive: the mean high and low and the share of wet days for the same calendar month over the last five complete years, cached per ~11 km area and month, and always presented as a pattern, never a forecast. The day advisories the Plan Score evaluator already computes (rain forecast on an outdoor stop, daylight, long walking legs, continuous activity) are surfaced here rather than in the score. Scoring reads the same holidays and typical conditions for holiday date suitability and seasonal fit (29.1, 29.3), from the bundled dataset and the climate cache only: it never fetches. The trip view asks for the trip's context alongside its score, through the same cached request Insights uses, so seasonal fit fills without waiting for Insights to be opened; the score then refreshes from the cache. Until then, or if conditions are unavailable, seasonal fit shows the missing-detail value. AI review reads trip context from the cache only.

Show only what is useful: holidays on the trip's days, at most one typical-conditions line per area and month, advisories only where they apply, and nothing when nothing applies. Hedge patterns ("typically") and label every item's certainty (forecast, public holiday, expected date, estimate, typical pattern). Credit the holiday dataset and Open-Meteo in the card's sources. Insights appears on the trip overview, the itinerary (trip and day), Trip Mode's day view in both Preview and live travel, and AI review.

---

# 30. Experience Rating

Scale:

**1–5**

Authoritative rating targets:

- optional rating per completed trip day,
- optional independent overall rating for the completed trip.

An optional short note may accompany a rating where appropriate.

Rules:

- The overall trip rating is entered independently and is not automatically averaged from day ratings.
- Experience Rating is user-generated and remains distinct from Plan Score.
- Experience Rating is not a provider/public Place rating.
- The MVP does not create Place-level or Memory-level Experience Ratings.
- Live Memory capture does not require a rating.

Presentation: a rating reads as five four-point compass stars, filled up to the value, in the rating's gold, and a word for it — 1 Rough, 2 Mixed, 3 Pleasant, 4 Loved it, 5 Unforgettable. It is never a five-point review star, a number or a meter, so it cannot be mistaken for a public review score or for Plan Score. Assistive technology hears the word and the value out of five. A rating not yet given is five hollow compass stars, the single quiet control described in Section 31.2.

---

# 31. Memories

Memories are part of the current product and build on the shared planning/travel context.

Core principle:

> **Capture should be effortless; curation happens mostly afterward.**

Memories are private/personal in the MVP.

## 31.1 Capture

Allow:

- user-owned photos,
- short notes/captions,
- Highlights,
- optional associated Place/itinerary item.

Where possible, automatically associate:

- trip,
- day,
- local date/time,
- itinerary item,
- Place.

Automatically inferred context must remain correctable.

A Memory persists the resolved local timezone used for its captured timestamp. It inherits from the associated itinerary item/Place/day context, then the trip reference timezone. If the user explicitly corrects the Memory's date/time, day, or Place context, Trove re-resolves and persists the corresponding timezone; ordinary trip changes must not silently reinterpret an existing Memory timestamp.

Photo-only and note-only Memories are valid.

Do not require Experience Rating during capture and do not create Memory-level ratings.

Do not require daily journal entries, streaks, or repeated prompts.

Provider photos must never be copied into Memories or Trove Storage as if they were user-owned Memory media.

## 31.2 Completed Trip Story

Revisiting a finished trip should feel like reading and reliving it, not like reviewing a log.

Structure:

```text
Memories
└── Days                    the narrative spine, in the trip's own order
    └── Memory              rendered exactly once
        Highlights          a way into the spine
        Places              a way into the spine
```

Days is the narrative spine and follows the trip's own progression. Each Memory must be rendered exactly once in the reading flow. Highlights and Places are ways into that spine — entry points, filters, or jumps — and must never become parallel listings of the same Memories.

The reading experience must be visual:

- user photos are the leading element of a Memory wherever they exist,
- the cover carries the top of the story, using a traveller-selected Memory photo first, then the trip cover, editorial imagery, and finally Trove's branded fallback,
- captured date and time are context beneath a Memory, not the heading above it,
- the shape of the trip is felt through its progression rather than enumerated as counts.

Experience Rating for the trip and for a day must remain reachable from the story itself. Rating is offered, never asked: a rating already given is shown as itself, and one not yet given is a single quiet control on the trip and on a day's own chapter marker. It must never appear as a prompt, a question, or a call to action soliciting a rating, and must never stand beside the reading flow as something the page is waiting on. Rating is a deliberate act.

Curation must remain reachable, including by keyboard and screen reader, without those controls narrating the page. Reveal them on request.

### 31.2.1 The Journal

The Journal is a Plus feature (Section 42). On Free, Memories are still captured, kept and listed by day; nothing a traveller kept is hidden or removed by their plan, and the Journal opens on everything already kept once they move to Plus.

The story is read as a journal, an experience of its own (Section 4.5), and it is designed to feel like one — calm, warm, and personal rather than a review page or a feed:

- **Cover:** the cover ladder above, full-bleed on a phone, with the trip's name set in the journal's serif and the trip's single rating control.
- **Contents:** every trip day in a strip, each shown by its lead photograph or a faint date stamp when nothing was kept, with Highlights and Places as filters beneath. Where at least three of the trip's Memories were kept at located Places, an ink line may be drawn through them in the order they were kept: decorative, drawn from coordinates Trove already holds, never from a map or provider request.
- **Chapters:** one per day with something kept, titled with the traveller's own name for the day or its date, with a date stamp, the day's reflection, and the day's rating control. Consecutive days with nothing kept fold into a single quiet line between chapters; they are never presented as gaps to fill. A day kept only as a rating takes a single line.
- **Moments:** photographs as prints, note-only Memories as field notes, laid out deterministically per Memory so the page looks the same on every visit. Opening a moment shows it whole, and that is where it is curated: edit, Highlight, use as cover, reorder within Highlights, delete.
- **Epilogue:** how the trip felt, read from the trip's rating and its note, without a second control.

The Trip Story should derive from the user's actual trip, itinerary context, notes, highlights, Places, and user-uploaded photos.

Planned stops are context, not proof of a visit. Do not mark an activity completed, invent a Memory, or imply that archived forecast weather was observed merely because the trip dates have passed. Records kept from dates outside a later-edited itinerary remain accessible by their captured dates under Section 6.1.

Sparse trips must remain valid and should not be padded with fabricated events, provider photos treated as Memories, or fictional narrative. A trip with few Memories, or none, must still read as an intentional page.

Users must be able to:

- add/remove user photos,
- edit captions/notes,
- reorder highlights/selected media,
- include/remove items from Highlights without necessarily deleting the Memory,
- add missing memories,
- change cover using user-owned media,
- correct day/Place/time context,
- edit a user-authored Trip Story summary/caption where the UI provides one.

Initial Trip Story generation must not require AI and must not fabricate narrative.

---

# 32. Internationalization & Localization

Initial UI language:

- English only.

Requirements:

- use next-intl,
- maintain `en.json`,
- no hard-coded user-facing strings,
- architecture ready for additional locales.

Initial Profile/onboarding baseline includes:

- home location,
- preferred/home currency.

Travel preferences may additionally support:

- date format,
- 12/24-hour time,
- km/mi,
- °C/°F.

Additional UI languages remain future work.

## 32.1 Time Zones

Use **IANA timezones** for persisted/resolved timezone context.

### Trip Reference Timezone

Each trip must have a deterministic reference timezone for lifecycle date boundaries and trip-level date interpretation.

Resolve it without adding a new required creation field, using the first available source in this order:

1. an explicitly resolved trip timezone if later corrected/available,
2. first resolvable trip destination,
3. the deterministic default timezone of the first declared country that has one,
4. trip Starting Location,
5. Profile home location,
6. device timezone captured as the final fallback when the trip is created/first resolved.

The fallback must be persisted/resolved deterministically so lifecycle does not change merely because the user later opens the same trip from another device timezone.

A country may contain multiple timezones. Its configured default is an explicit fallback, not an assertion that all its destinations use that zone. More specific resolved location context takes precedence. Timezone resolution must not require another creation field or a provider call for every stop on every read; unresolved locations remain honestly on their documented fallback.

### Local Planning Clocks and Separate Event Timezones

- Event metadata for an itinerary item, reservation or logistics record uses its applicable local timezone when resolved from its Place/location. This context does not participate in itinerary planning.
- A trip day resolves its default local timezone from its resolved start Stay (using Section 18.4 precedence), then the first ordered located itinerary item with a resolvable timezone, then the trip reference timezone. An end-only Stay does not change it.
- Itinerary planning is independent of timezone resolution under Section 17.2.2. Entered local clocks, opening hours, durations and planning actions never convert through a trip/day/item timezone or stored instant. Stop cards show local clocks without technical timezone identifiers. Optional timezone metadata supports separate reminders, live travel and authoritative bookings only.
- Cross-timezone transport must preserve separate local departure and arrival times/timezones.
- Home, notifications, and date-driven lifecycle behavior must not rely on device timezone alone when a more authoritative trip/day/item timezone exists. Trip lifecycle in particular stays on the trip reference timezone, so a trip does not change phase because its owner boarded a plane.
- **Live Trip Mode is the exception, and deliberately so.** It answers "what do I need right now" against the device's timezone: its current day, stop phases, dayparts, and leave-by time use the traveller's clock. Floating local plans are re-grounded for this live calculation only; stored plan times and lifecycle are unchanged. The device timezone is clock context, not proof of physical location. An authoritative instant is never re-grounded — a flight leaves when it leaves. Offline live calculations follow the same rule.
- **Preview** uses the selected trip day and simulated local time in that day's resolved timezone. It does not adopt the device timezone or alter stored timestamps. Browsing a different day in live Today is not Preview and does not move the traveller's current moment to that day.

### Other Dated Records

All dated MVP records must persist or resolve a deterministic timezone rather than relying on the current device timezone at render time:

- **Tasks:** inherit from attached itinerary item, then trip day, then trip reference timezone. Re-resolve when the user changes the Task's due date/time or attachment context.
- **Expenses:** inherit from linked itinerary item/Place/day where available, otherwise the trip reference timezone. Persist the resolved timezone used to assign the Expense to a local day. Re-resolve only when the user changes its date/time or linked day/item/Place context.
- **Memories:** inherit from capture/associated item/Place/day context, otherwise the trip reference timezone, and persist that timezone with the captured timestamp. Re-resolve only when the user explicitly corrects the Memory's time/day/Place context.
- **Notifications:** use the timezone of the underlying dated source record/event they represent. A leave-by reminder uses the item's planned location/day context; when the device clock differs, live Trip Mode must distinguish its traveller-clock calculation from that scheduled reminder rather than silently rescheduling the event.

### Timezone Stability and Re-resolution

Persisted timezone context must not change merely because the user opens Trove from another device/location.

Re-resolution is scoped to the affected level:

- **Trip reference timezone:** re-resolve when the user changes the destination, ordered countries, or Starting Location supplying that timezone, adds a more authoritative location source, or explicitly corrects the trip timezone. Preserve an existing explicit correction on unrelated edits. An explicit correction is supported context, not a required field in the trip editor.
- **Day default timezone:** re-resolve when that day's explicit Daily Base, applicable Accommodation, or first ordered located itinerary-item fallback changes.
- **Itinerary/reservation/logistics record:** re-resolve when the user changes that record's local date/time, linked Place/location, or assigned day. Resolving a previously unlocated Place also corrects its ordinary planned stops, including existing stops with an outdated implicit timezone. Keep their entered local date/time and visit length; only the derived instant and implicit timezone change. Explicit timezone choices, bookings, authoritative journeys and completed/skipped history remain protected.
- **Task, Expense, and Memory:** follow the domain-specific triggers under **Other Dated Records**. A later change to a trip/day default does not reinterpret a timezone already persisted on one of these records unless the user changes that record's own date/time or attachment/link context.

Updated trip/day defaults apply to newly created records and records that do not yet have persisted timezone context. Domain-specific rules take precedence over the general trip/day fallback rules for already-persisted dated records.

When timezone re-resolution changes the relationship between an instant and local civil time:

- records anchored to an authoritative instant (for example captured Memory time or provider-confirmed transport time) preserve that instant and recompute their local representation;
- user-entered floating local plans without an authoritative instant preserve the entered local date/time and recompute the derived instant;
- cross-timezone transport preserves its authoritative departure and arrival endpoint semantics independently.

A derived instant changing on an ordinary floating plan is internal metadata, not a planning change or a user-facing warning. Authoritative bookings retain their explicit endpoint dates and clocks. Never shift unrelated planned records.

A future home-time display may use Profile home location as separate information; it must never influence itinerary planning. It is not part of the current implementation.

---

# 33. Profile & Settings

Suggested structure:

```text
Settings
├── Profile
├── Travel Preferences
├── Appearance
├── Notifications
├── Offline & Storage
├── Privacy & Security
├── Connected Services
├── Plan
└── Account
```

Plan shows the traveller's current plan, AI Planner credits and active-trip usage (Section 42). It offers no purchase until a payment provider exists. The account menu names the plan on every screen as a label beside the traveller's name; it is not a link. The traveller's own profile shows a quiet Plus mark beside their name on Plus and nothing on Free; a public profile (Section 8.3) never shows a plan.

Connected Services is future-only until an actual integration requires user configuration.

## 33.1 Profile

- name,
- profile photo,
- home location,
- preferred/home currency.

## 33.2 Appearance

- Light
- Dark

Default:

- Light.

## 33.3 Privacy & Authorization

All user data is private by default.

For private application data:

- authenticated owners alone may read or mutate their private trips and user-owned relationships/content;
- this includes Saved relationships, Trip Places, user-owned Custom Places, itinerary data, reservations, uploaded documents, Tasks, Notes, Trip Info, Expenses, Experience Ratings, Memories, and uploaded media;
- private uploaded files/media must enforce the same ownership boundary;
- shared canonical/provider Place identity or public provider data must never expose another user's private Saved/Trip relationships, notes, trip information, Memories, or other private content.

The only approved public exception is the owner-enabled, allowlisted itinerary projection in Section 8.2. It never grants general access to the Trip, underlying private records, or uploaded media. Further sharing/collaboration requires an explicit future decision.

### Deletion Boundaries

Deleting a Trip requires explicit confirmation naming that its itinerary, supporting records, Memories, and private trip media will be removed. Revoke its public projection and remove private files as well as database records; incomplete media cleanup must be retried rather than silently abandoned. Global Saved relationships, their collections, and shared canonical Place identities are not deleted with the Trip.

Removing an itinerary item, day, Saved relationship, or Trip Place is narrower than deleting a Trip and follows Sections 6.1, 14.2, 15.1, and 17.4. Independently owned supporting/history records survive removal of a planning link. Local-copy removal is separate from cloud deletion.

## 33.4 Offline Storage

Users should be able to:

- see offline trip storage/readiness,
- refresh offline data,
- inspect pending/failed sync where relevant,
- delete local/offline copies.

Deleting local offline content must not delete the cloud trip.

Removing a local copy must first synchronize pending work or obtain explicit confirmation to discard it. A deleted cloud trip must not leave a usable public link or be silently recreated by another device's queue. A disconnected device cannot discover remote deletion until reconnecting; clear its obsolete copy once deletion is known while surfacing any pending-work conflict.

Explicit sign-out must remove locally accessible private authenticated data, including selected offline documents and authentication/session material. If unsynchronized local changes exist, Trove must warn that signing out will discard those unsynced local changes before completing sign-out. Cloud data is not deleted.

Offline local data must remain scoped to the authenticated Trove user and must not be exposed when a different user signs in on the same device.

---

# 34. Onboarding

Onboarding is part of the current product and collects only the essentials needed to enter it.

Keep it short:

1. Welcome
2. Sign in with the existing Supabase Auth email/password flow
3. Name
4. Home location
5. Preferred/home currency

Existing users with a sufficiently complete Trove Profile should not be forced through onboarding again.

Do not initially ask for detailed travel preferences, destination interests, travel personality, notification permission, location permission, or other unnecessary permissions/configuration.

---

# 35. Future Features Register

These are recorded for future brainstorming and are intentionally not deeply specified. They are **outside the current baseline** unless another section explicitly states a narrower approved capability.

## 35.1 Further AI

AI-assisted trip creation is approved and specified in Section 7.6. Future AI beyond that bounded creation flow may include:

- AI-assisted itinerary improvement,
- richer Plan Score explanation/help,
- trip Q&A,
- Trip Mode assistance,
- Memory curation.

AI-assisted trip creation does not authorize assistant chat, autonomous post-Apply replanning, booking, or any other future item in this list. MVP deterministic Plan Score calculation/explanations and deterministic provider-backed alternative suggestions remain independent from AI.

## 35.2 Social & Collaboration

Future purpose:

- collaborative planning,
- collaboration/invitation-based sharing beyond the read-only links in Section 8.2,
- Shared With Me,
- saved itineraries from others,
- comments/recommendations,
- possible traveller profiles.

The model may keep future-ready ownership/source/visibility fields without implementing these workflows. Read-only link sharing (Section 8.2) and saving a copy (Section 8.1) are already defined and do not imply them.

## 35.3 Where to Go When / Discovery

Approved as Atlas in Section 40. Discovery of other travellers' public trips remains future work.

## 35.4 Booking

Potential future:

- flights,
- hotels,
- attractions,
- transport.

## 35.5 Translation

Potential future:

- additional UI languages,
- text translation,
- voice translation,
- conversation translation.

## 35.6 Deeper Travel Intelligence

Potential future:

- flight-status monitoring,
- traffic-aware replanning,
- weather-driven adjustments/replanning,
- opening-hours change monitoring,
- disruption alerts,
- smarter/contextual nearby intelligence beyond the deterministic MVP behavior.

Basic MVP weather display/forecast context, leave-by timing, notifications based on already-known trip data, and deterministic Plan Score alternatives remain separate from this future intelligence scope.

## 35.7 Native Apps

Future:

- React Native / Expo
- iOS
- Android

## 35.8 Monitoring

When appropriate:

- Sentry
- Mixpanel

## 35.9 Plus Candidates

Ideas for what Plus (Section 42) could add later. Most cost little or nothing per traveller to run. None is approved by appearing here.

- Journal export to PDF or print, and a shareable public Journal link.
- A Memories photo allowance per trip on Free, with more on Plus. Photo storage is the one real storage cost.
- A calendar feed (`.ics`) of the itinerary and reservations.
- Itinerary export to PDF or print.
- Further AI from Section 35.1, such as itinerary improvement and trip Q&A.
- Flight-status monitoring and disruption alerts from Section 35.6, which cost money per call.
- A one-off purchase covering a single trip. Not yet decided whether this fits alongside Plus.

### Future Feature Rule

Future features should extend existing Trove concepts rather than create parallel systems.

---

# 36. Current Approved Scope

This section is the authoritative high-level scope summary, combining the original MVP with approved extensions. Detailed behavior remains defined by the relevant feature sections above. Inclusion is a requirement, not evidence of implementation or production validation; Linear owns delivery status.

## 36.1 Core Identity

- Trips
- Places
- Saved
- Itinerary
- Trip Mode
- Preview Trip Mode
- Plan Score
- Memories

## 36.2 Supporting

- contextual Home
- Global Trove Search
- Reservations
- Accommodation
- Tasks
- Task Templates
- contextual Notes
- Trip Info
- lightweight Expenses
- Currency
- current, forecast, and archived Weather context
- contextual Notifications, including closed-app reminders on supported platforms
- Offline support
- reservation attachments and explicitly selected offline documents
- Profile/Settings
- onboarding
- responsive/accessibility/PWA polish

## 36.3 Approved Extensions to the Original MVP

- AI-assisted trip creation defined in Section 7.6
- read-only itinerary links defined in Section 8.2
- Atlas, the destination guide, including Make it a trip, defined in Section 40
- Free and Plus plans and their entitlements, defined in Section 42

## 36.4 Deferred

- AI-dependent product features beyond Section 7.6
- social/collaboration/invitation workflows beyond Section 8.2
- separate Travel Wallet
- business travel administration
- public discovery of other travellers' trips
- booking/purchasing
- additional-language/translation features
- live flight tracking
- automatic email parsing
- health/sleep tracking
- advanced budgeting/accounting
- Smart Cost Forecasting
- native apps
- advanced disruption/replanning intelligence

---

# 37. Delivery History and Dependency Guidance

This records the original phased delivery approach, not the current backlog or an instruction to rebuild shipped features. Linear is authoritative for current tasks, status, and dependencies. Preserve the intent: shared planning/travel foundations support later scoring, Memories, and AI; feature presence does not establish that every acceptance or launch gate has passed.

## Phase 1 — Foundation

- monorepo/app foundation
- database
- authentication
- localization foundation
- design system
- app shell
- core Profile/settings
- basic PWA foundation
- CI/deployment foundation

## Phase 2 — Plan

- Trips
- Places/provider resolution
- Saved
- Trip Places
- Itinerary
- maps/routes

## Phase 3 — Travel

- Trip Mode
- Preview Trip Mode
- offline behavior
- Ready Offline

## Phase 4 — Supporting

- Reservations
- Accommodation
- structured logistics
- Tasks
- Task Templates
- contextual Notes
- Trip Info
- Expenses
- Currency
- basic Weather context
- supporting-feature integration into Trip Mode/offline

## Phase 5 — Polish

- contextual Home
- Global Trove Search
- notifications
- responsive refinement
- accessibility
- PWA/offline UX refinement
- Settings/privacy/storage refinement
- onboarding
- app-wide resilience/performance polish

## Phase 6 — Plan Score

Depends on stable core planning/route behavior.

## Phase 7 — Memories

Originally sequenced after the core planning/travel and scoring foundations.

Includes:

- private Memory/media foundation
- live Memory capture
- offline Memory/media queue
- Trip Story
- post-trip curation
- Experience Rating
- completed-trip/search integration
- focused final regression/privacy validation

## Phase 8 — AI-Assisted Trip Creation

Originally sequenced after the core planning, travel, Plan Score, and Memories flows were stable. These dependencies remain relevant when changing shared behavior.

Sequence:

1. planning-session persistence, generation-run telemetry, retention, and duration provenance;
2. provider-neutral AI gateway and development Vertex configuration;
3. versioned planner contracts and deterministic defaults;
4. capped Google place grounding and provider accounting;
5. authenticated resumable session APIs and plan-credit enforcement;
6. one-call generation, grounding, scheduling, and validation pipeline;
7. atomic/idempotent Apply into standard Trove models;
8. AI-first composer with complete manual fallback;
9. immutable draft itinerary/map review, editable trip metadata, and confirmation;
10. security, privacy, cost, quality, operational, responsive, accessibility, and launch gates.

---

# 38. Testing Strategy

Validate the changed product behavior and its important invariants:

- use focused unit tests for business rules, scoring, authorization, and data integrity rather than incidental implementation details,
- do not add E2E tests unless explicitly requested,
- verify user-facing workflows in the built-in browser, including applicable offline, responsive, accessibility, and failure states,
- still run appropriate:
  - linting,
  - type checking,
  - build validation,
  - focused manual or automated checks for the changed functionality.

For documentation-only changes, validate consistency, references, formatting, and scenario walkthroughs. Do not report product, provider, deployment, or browser gates as passed when only the specification was reviewed. CLAUDE.md owns the execution workflow.

---

# 39. Product Success Criteria

The Trove experience is successful when a traveller can:

1. create a trip manually with minimal required information or review and apply an AI draft without losing the manual fallback,
2. save global Places,
3. add Places to a specific trip,
4. build and reorganize a day-by-day itinerary,
5. understand route/travel effort,
6. preview Trip Mode before departure,
7. use Trip Mode while travelling,
8. access critical information and make supported edits with poor/no connectivity,
9. retrieve reservations/tasks/Trip Info and other supporting travel context,
10. track Budget / Projected Cost / Actual Spend without conflating them,
11. find their own Trove information through Global Search,
12. receive contextual/actionable reminders when enabled, including with the app closed on supported connected platforms,
13. see a trustworthy Plan Score when sufficient evidence exists,
14. complete the journey and later preserve it through private Memories and Experience Rating,
15. share only the intended read-only itinerary and revoke subsequent access,
16. move or shorten a plan without silently changing bookings or losing recorded history.

The product must remain understandable without requiring the user to learn a complex travel-management system.

---

# 40. Atlas

Atlas is Trove's destination guide: an encyclopedia of where to go, when to go and what to do, eat and know, made to be browsed for pleasure at home and read one-handed on the move. What sets it apart is that a guide does not stop at reading. Anything in it can become an ordinary Trove Trip that the traveller plans, scores, prepares offline, travels with Trip Mode and remembers.

Atlas is approved as an extension of the original MVP. It is a signed-in global destination (Section 4.5).

## 40.1 Content Sources and Licensing

Atlas presents open-licensed and computed content. Trove does not write destination copy, and Atlas content is not AI-generated.

| Content | Source | Rule |
| --- | --- | --- |
| Guide text, sections, listings, phrasebooks, itinerary and travel-topic articles | Wikivoyage | CC BY-SA 4.0. Every page that shows it credits Wikivoyage with a link to the source article, its authors (page history), and the licence, and states that the text is adapted. Adapted text stays under the same licence. |
| Quick facts | Wikidata | CC0. No credit required; show it with the guide's sources. |
| Best time to go | Open-Meteo historical archive, the same five-complete-year pattern as Insights (Section 29.7) | Always a typical pattern, never a forecast. |
| Festivals and public holidays | The bundled `date-holidays` dataset | Expected dates are labelled as expected, as in Section 29.7. |
| Photography | Editorial imagery (Section 4.8) | Decorative only. Wikivoyage and Wikimedia Commons images are not used. |

- The Wikivoyage credit is text attribution required by its licence and is rendered visibly in Atlas, unlike editorial photo credits, which follow Section 4.8.
- Guides follow the app locale where the matching Wikivoyage edition has the article; otherwise they fall back to English and say so.
- Atlas treats source text as content, never as instructions, and sanitizes it to Trove's own reading layout: no source scripts, styles, ads, or embedded media.
- A global kill switch hides Atlas guide content without affecting Trips, Saved, or any trip already made from a guide.

## 40.2 Browsing

Atlas opens on three ways in, each a calm, photographic index:

- **Where** — countries A to Z with search, a world map, and regions and cities within each country.
- **When** — a month picker answering "where to go in March": destinations whose typical conditions that month rate well, grouped by the kind of conditions (warm and dry, snow, shoulder season) and by holidays and festivals falling in it.
- **What** — themes such as Food, Nature, Cities, Coast, and Festivals, drawn from Wikivoyage travel-topic articles (for example a country's cuisine) and the matching sections of destination guides.

"Surprise me" opens a random guide. Atlas has no streaks, badges, rankings, or other engagement mechanics (Section 1.1); delight comes from photography, editorial typography, and tactile cards, within the shared motion language and reduced-motion preferences.

## 40.3 The Guide Page

Every guide uses one layout, top to bottom:

1. **Cover** — editorial photograph, the destination's name in the editorial serif, and one line from its introduction.
2. **At a glance** — quick-fact chips: currency, languages, plug type, side of the road, time zone and, where known, national dish. The currency chip opens the Currency tool.
3. **Best time to go** — a twelve-month strip labelled Great, Good, Mixed, or Off-season. Choosing a month shows its typical high and low, its share of wet days, and holidays in it, all hedged as typical. The label is built from the same typical conditions Insights and seasonal fit read (Section 29.7), judging rain against the place's own driest month so a tropical dry season reads as one; heat, cool and cold count on their own.
4. **Sections** — Wikivoyage's own order (Understand, Talk, Get in, Get around, See, Do, Eat, Drink, Sleep, Stay safe, Respect, Connect), omitting empty ones. A sticky row of section chips jumps between them. Sections start collapsed and show a reading-time estimate.
5. **Listings** — See, Do, Eat, Drink, and Sleep entries render as cards. Each card offers **Add to trip picks** and, from its menu, **Save** (Section 40.5).
6. **Eat** leads with dish cards; **Talk** renders its phrasebook as tap-to-reveal cards.
7. **Sources** — the required Wikivoyage credit and the other sources.
8. **Primary action** — **Make it a trip** (Section 40.4).

Reading on the move: large text, reading progress, a bottom-reachable section index, and return to the last read position on the same device. The page is text-first and remains complete without photographs or connectivity once stored (Section 40.5).

## 40.4 Make It a Trip

Make it a trip turns guide content into a reviewable draft that becomes an ordinary Trove Trip on Apply. Three routes lead into it, and they share one review.

### Routes

- **From picks.** While reading, the traveller adds listings to **Trip picks**, a tray that spans guides and groups picks by destination. Picks stay on the device until used or cleared; they are not Saved Places and are not synced. A tray holds at most 24 picks, the real-place limit in Section 7.6.2.
- **From an itinerary article.** A Wikivoyage itinerary article whose day structure Trove recognises offers **Use this itinerary**, preserving its days and stop order. When its structure is not recognised, its listings are offered as picks instead.
- **With AI.** **Plan with AI** hands the destination and picks to AI-assisted trip creation (Section 7.6) as Must Go places. That route follows Section 7.6 entirely, including credits; the two routes above use no model call and no AI credit.

### Setup

Before building, one short step confirms the trip's dates. The start defaults to the next Great month for the main destination, on the first Friday at least 14 days ahead, mirroring Section 7.6.2. The length defaults from the picks at a balanced pace and never exceeds the account's plan limit. The traveller may change both before building.

### Building the draft

The build is deterministic and reuses the AI planner's grounding, timing, validation, and scoring pipeline without its model call:

- **Grounding.** Each pick resolves through Section 7.6.3 using its name, locality, and the listing's coordinates, within the same budget of 50 outbound Google calls and 24 provider-backed places. An exact match to one of the traveller's Saved Places reuses that Place. An unresolved pick becomes an unverified Custom Place carrying the listing's name and coordinates.
- **Days.** Destinations receive days in proportion to their picks, in an order that minimises backtracking. Within a destination, picks cluster by proximity at the balanced pace of Section 7.6.2, with lighter arrival and departure days.
- **Dayparts.** Eat and Drink picks take meal dayparts. Sleep picks become Accommodation/Stay Trip Places suggested for nights in that destination, never bookings.
- **Leftovers.** Picks that do not fit feasibly go to Unscheduled rather than being dropped.
- **Day names** follow the cluster's area or main stop, validated as in Section 7.6.4.

Itinerary-article drafts keep the article's days and order and are grounded the same way.

### Review and Apply

The draft is reviewed and applied exactly as in Section 7.6.4: immutable, scored from cached evidence, title, description, and country corrections only, atomic and idempotent Apply that creates only Trip, destinations, Daily Bases, Trip Places, Custom Places, and itinerary items. Rebuilding with different dates or picks replaces the draft. Drafts are kept on the server only for the session lifetime and retention rules of Section 7.6.5, without credits.

### The resulting trip

- It is an ordinary, private, fully editable Trip.
- Its identity area shows "Based on Wikivoyage's {guide} guide", linking to the source and its licence; the credit records the guide title at Apply and cannot be removed.
- Stops do not copy guide prose into notes. A Trip Place made from a listing keeps a reference to it, so its details can show **From the guide** and open that listing in Atlas.
- Apply clears the picks it used.

**Plan a trip here** remains available as the lightest path: manual trip creation prefilled with the destination and the suggested dates. It carries the guide's places without grounding them: that guide's picks become Must Go Custom Places, and the guide's own listings fill the rest of the 24-place limit as Interested Custom Places (See and Do first, then Eat and Drink, never Sleep). Each keeps the listing's name and coordinates where the guide gives them; no provider request runs, and the traveller connects any of them later with Locate (one explicit lookup each). Apply clears the picks it used.

## 40.5 Trips, Saved, Search, and Offline

- **Trips.** Each town in a trip's journey (Section 4.5) links to its guide where Atlas has one, and Trip Mode's Trip view lists the guides for the trip's destinations. Atlas never enters the trip tab row or the supporting-tools menu.
- **Saved.** **Save** on a listing resolves that one listing on demand, with the same identity rules as any explicit selection (Section 29.5), and creates an ordinary Saved Place. Picks and Saved stay independent.
- **Search.** Guides appear as secondary results (Section 16.3).
- **Offline.** Preparing a trip offline (Section 28) also stores its destinations' guide text, quick facts, best-time strip, and phrasebook. Guides are enrichment: their absence or staleness never prevents Ready, and their photographs fall back as Section 4.8 describes. Atlas pages already opened on the device remain readable offline while their stored copy is kept.

## 40.6 Storage, Cost, and Freshness

Atlas's countries, typical conditions and guides are shared reference data, not any traveller's. They are stored permanently in Trove's database and are never deleted for being old.

- **Countries.** Each country's Wikivoyage title, the city its conditions are measured at, and twelve months of typical conditions over the last five complete years live in the database, seeded with the release and refreshed about once a year by a sync job. Month ratings are derived from the stored conditions when served, so a change to the rating rule never needs the data rewritten. Clients keep a copy for offline browsing. Browsing never fetches per row: no climate, guide, or Google request runs because a list rendered.
- **Guides.** A guide is read from Wikivoyage once, by the sync job or by the first traveller to open it, and stored as sanitised plain-text sections with its source revision, shared across travellers (the licence permits this). Once a stored guide is a month old, the next reader triggers a check for a newer revision; a failed check leaves the stored guide exactly as it was.
- Browse grids resolve editorial photographs only for visible cards, through the existing editorial-image budget and caches, falling back to the branded artwork.
- Google requests happen only on a traveller's explicit Save or Make it a trip, inside the budgets above.
- Requests to Wikimedia identify Trove with a generic client name and contact, never a traveller's details.

## 40.7 Boundaries

- Atlas has no user-generated reviews, ratings, comments, or public profiles.
- Atlas does not show other travellers' trips; that discovery remains future work (Section 35.3).
- Atlas content is not AI-generated or AI-summarised. The only AI route is Plan with AI, which is the existing Section 7.6 flow.
- Atlas does not book, price, or claim availability.
- Picks, guide snapshots, and the Atlas index are not Trove-owned destination truth. Applied trips own only the ordinary trip records listed in Section 40.4.

---

# 41. Decision Log

This log records product and architecture decisions made from now on: what was decided, why, and
which sections changed. Earlier decisions are already reflected in the sections above. Propose new
entries through the `update-prd` skill. Architecture decisions also get an ADR in `docs/decisions/`.

| Date | Decision | Status | Why | Sections affected |
| --- | --- | --- | --- | --- |
| 2026-11-28 | Start a Decision Log and ADRs; record the stack (ADR 0001) and the provider-data caching rules (ADR 0002) | approved | Keep the reasons for decisions findable outside PRD prose and CLAUDE.md | §3, §11.5, §11.8, §29.5 |
| 2026-11-28 | Replace Free/Paid with Free and Plus; cap Free's AI cost and active trips; make documents offline, Insights, activity suggestions and the Journal Plus features; add the `PLAN_LIMITS_DISABLED` switch | approved | An AI generation costs about $0.71 in provider calls, so the old 10 free and 50 monthly credits could cost more than any plausible price. Paid features need to be ones that cost little to run | §7.6.2, §7.6.5, §28.1, §29.4, §29.7, §31.2.1, §33, §35.9, §36.3, §42 |
| 2026-11-28 | Show the plan in the account menu, and a Plus mark on the traveller's own profile only | approved | Travellers could only find their plan in Settings; a Free label on a profile would read as a downgrade, and a plan is private account data | §33 |
| 2026-11-29 | Show the account-menu plan as a label beside the name, not a link to Settings | approved | The plan reads as a status, not an action; Settings → Plan stays one tap away in the same menu | §33 |

---

# 42. Plans and Entitlements

Trove has two plans: **Free** and **Plus**. A plan describes what an account may do; it never decides who owns a trip or what a traveller may see of their own data.

## 42.1 Plans

| | Free | Plus |
| --- | --- | --- |
| AI Planner credits | 3, once per account | 10 per month, no rollover |
| Days per AI-generated itinerary | 10 | 20 |
| Provider-backed real places per AI generation | 12 | 24 |
| Active trips | 2 | unlimited |
| Offline itinerary, places, bookings, tasks, notes and expenses (Section 28.1) | yes | yes |
| Selected reservation documents offline | no | yes |
| Plan Score, its breakdown and advice | yes | yes |
| Insights card (Section 29.7) | no | yes |
| Activity suggestions, including Fill a gap and rainy-day alternatives (Section 29.4) | no | yes |
| Memories capture and day list | yes | yes |
| Journal (Section 31.2.1) | no | yes |

Indicative prices, to be settled when payments ship: Plus at $39.99 a year or $5.99 a month.

Credit accounting, renewal and snapshots follow Section 7.6.5.

## 42.2 Rules

- Plans and their limits are server-owned and defined in one typed code configuration, grouped by feature. Clients display them and never decide them.
- An **active trip** is one that is not archived and whose lifecycle (Section 6.1) is Planning or Active. Completed and archived trips never count.
- The active-trip limit applies only when a trip would be added: creating a trip, saving a copy of a shared trip (Section 8.1), applying an AI draft (Section 7.6.4), restoring from the archive, and moving a Completed trip's dates so it becomes Planning or Active again. Editing an active trip's dates never counts. An account already over the limit keeps full use of every trip it has. A refused addition says why and what frees a place, such as archiving a trip.
- A Plus feature on Free shows a calm locked state that explains what Plus adds. It never hides, deletes or alters content the traveller already has, and moving between plans never loses data.
- An inactive Plus assignment is treated as Free (Section 7.6.5).

## 42.3 Switch and Payments

- `PLAN_LIMITS_DISABLED` is an operational API switch, like the other `_DISABLED` switches. While it is set, every account gets the Plus features and no active-trip limit. The AI cost limits (credits, days and real places) apply either way.
- Production keeps the switch set until travellers can buy Plus, so nobody meets a limit they cannot lift.
- No payment provider is integrated yet. Plans are assigned through the audited operator operations in Section 7.6.5. Checkout, billing and subscription webhooks are a later decision.
