# BohraDay

BohraDay is a React + TypeScript + Vite application for a responsive Dawoodi Bohra calendar. The calendar supports Gregorian-first and Hijri-first browsing, date conversion, and miqaat listings.

## Current scope

- Gregorian-first and Hijri-first monthly browsing.
- Annual overview in either calendar system.
- Miqaat list and event search.
- Gregorian ↔ Hijri date converter.
- Month/year navigation without a hard-coded 2026–2035 limit.
- Five-minute API response caching with in-flight request deduplication.
- Calendar date-window loading with conversion cross-checks and complete-day validation. Gregorian months are assembled from overlapping 14-day probes; global Miqaat search covers 2026–2035 using 28-day probes plus an explicit final-date probe.
- Does not invent dates when the API is unavailable.

## Internal source and integration notes

The primary upstream data source is Mumineen.org. The adapter uses these public endpoints:

- `GET /api/v1/convert/to-hijri/{gregorian-date}`
- `GET /api/v1/convert/to-gregorian/{hijri-date}`
- `GET /api/v1/calendar/{gregorian-date}?greg=true` (full Misri month and miqaat data)

The full-month response has been live-checked by the project owner and returned `data.days` and a month-level miqaat array. Conversion was also checked in both directions for 28 November 2026, and historical (2020) and future (2030) conversion examples were returned successfully. These checks establish endpoint reachability and example response compatibility; they do not independently prove the calendar's accuracy or completeness for every date.

The calendar adapter now:

- Converts the first and last Gregorian dates and checks those results against the calendar data.
- Probes the calendar endpoint every 14 days (and the final date) because its returned date window is aligned to the Bohra/Misri month rather than Gregorian month boundaries.
- Merges overlapping/adjacent date windows and verifies that every Gregorian day in the requested month is present.
- Builds global Miqaat discovery across 2026–2035 using 28-day probes plus an explicit final-date probe, and verifies complete daily coverage before caching the index.
- Requires every Gregorian day in the requested month to be present.
- Cross-checks the first and last daily records against the conversion endpoint.
- Associates a miqaat only when both its Gregorian and Bohra dates match the day record; mismatches are not silently attached to another day.
- Deduplicates concurrent requests and caches successful responses for five minutes.
- Fails visibly on malformed or incomplete calendar responses rather than fabricating dates.

## Calendar integrity status and limits

**Verified by owner-provided live checks:** sample conversion in both directions for 2026-11-28; sample historical conversion for 2020-01-01; sample future conversion for 2030-01-01; a full-month response containing daily dates and miqaat records for a month spanning November/December 2026; and a month-specific miqaat response.

**Not yet verified:** independent religious/calendar accuracy; exhaustive date coverage across 2026–2035; completeness of all miqaat records for every month; behavior for every historical/future year supported by the service; browser CORS from every deployment origin; and the upstream API's long-term stability. Round-trip conversion alone is not an independent accuracy check because both directions may share the same underlying error.

The live sample also contained a location metadata inconsistency for an event whose displayed place name and location slug/state/coordinates did not agree. BohraDay does not attempt to correct upstream location metadata without an authoritative confirmation. This is a data-quality issue to flag during a wider miqaat audit.

## Data integrity principles

- Do not substitute a generic Saudi/moon-sighting Hijri calendar for the Dawoodi Bohra Misri calendar.
- Preserve upstream event names and dates; keep editorial additions separately identified.
- Do not silently repair conflicting dates or location metadata.
- Confirm local programme details with the relevant Jamaat announcements.
- A successful API response is not, by itself, proof of calendar correctness or miqaat completeness.

## Run locally

```bash
npm install
npm run dev
```

## Build and test

```bash
npm run build
npm test
```

## Deployment

This is a static Vite app and can be deployed to Firebase Hosting, GitHub Pages, or another static host after the API integration is verified.

## Data integrity principles

- Mumineen.org is the primary data source.
- Keep source attribution visible.
- Do not silently substitute a generic Hijri calendar.
- Verify local Jamaat announcements for programme-specific details.
- Preserve API event names and dates; any editorial additions should be separately identified.


## Firebase and private events

This release uses Firebase Authentication (email/password) and Cloud Firestore. Copy `.env.example` to `.env.local` if needed; the supplied `.env.local` is configured for the BohraDay Firebase Web App.

Install the Firebase SDK and refresh the lockfile:

```bash
npm install
```

In Firebase Console, ensure Email/Password is enabled. In Authentication → Settings → Authorized domains, ensure `localhost` is present for local development. In Firestore → Rules, publish the contents of `firestore.rules` before saving user events. The rules intentionally require verified email addresses and deny all unmodelled collections.

Then run:

```bash
npm test
npm run build
npm run dev
```

Open the local URL printed by Vite. Register an account, verify the email, sign in again, then create a private event. CSV import/export is available in My calendar.

See `docs/COMBINED-RELEASE-STATUS.md` for explicit implementation boundaries. Family sharing, XLSX support, recurrence expansion in calendar views, and independent miqaat certification are not represented as complete.


## Basic offline and installable app

BohraDay includes a lightweight web app manifest and service worker. On supported browsers, users can install it from the browser's install/share menu. iOS users can use Safari's Share → Add to Home Screen flow.

The service worker caches the application shell and same-origin build assets. Public calendar API responses are separately retained in the browser Cache API (up to 150 most recently used responses) and can be used as a fallback when the network is unavailable. Cached calendar data may be out of date; reconnect to refresh it.

Personal-event operations remain online-only. The app does not implement offline personal-event writes, background synchronization, or conflict resolution. Private Firestore data is not added to the public calendar cache.
