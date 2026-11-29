# BohraDay Calendar Integrity Release

## Implemented in this release

1. **API request efficiency** — Gregorian month loading now uses the upstream full-month endpoint for the first and last dates rather than issuing one conversion request per day. Successful responses are cached for five minutes, and simultaneous requests for the same URL share one in-flight request.
2. **Data validation** — date strings are validated; malformed month payloads fail explicitly; every requested Gregorian date must be present; boundary dates are cross-checked against the conversion endpoints; miqaats are attached only when both Gregorian and Bohra dates match.
3. **Automated tests** — coverage added for a complete Gregorian month assembled from two full-month responses, correct event association, incomplete month rejection, and invalid month arguments.
4. **Performance** — repeated annual/monthly loads can reuse cached results and concurrent requests are deduplicated.
5. **Documentation** — live checks and known verification gaps are recorded in README and here.

## Verification evidence currently available

The project owner supplied live API responses showing:

- 2026-11-28 converts to 1448-06-19 and converts back to 2026-11-28.
- 2020-01-01 converts to 1441-05-06.
- 2030-01-01 converts to 1451-08-26.
- 1448-09-01 converts to 2027-02-06.
- A full calendar response for 2026-11-28 includes a `days` collection and a month-level miqaat collection.
- The month-specific miqaat endpoint returns the event list.

These are sample checks only. They do not certify every day or miqaat in the target decade.

## Outstanding audit items

- Independently compare dates against an authoritative Bohra calendar source, not just the same API's reverse conversion.
- Audit all months in 2026–2035 for missing/duplicate miqaats and date mismatches.
- Record and resolve upstream metadata inconsistencies only after source confirmation. One sample location record had conflicting place metadata.
- Verify browser CORS and deployment behavior from the intended hosting origin.
- Re-run the full automated suite and production build in the user's project environment before merging this release.

## Important technical note

The current adapter expects the live full-month endpoint to expose `data.days` and a month-level miqaat array (`miqaats` or `miqats`). If the upstream response schema changes, the adapter intentionally raises a visible error instead of rendering an incomplete or invented calendar.
