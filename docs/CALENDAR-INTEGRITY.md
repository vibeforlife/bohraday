# BohraDay Calendar Integrity Release

## Implemented in this release

1. **Date-window loading** — The calendar endpoint returns a date window aligned to the Bohra/Misri month containing the requested date, not necessarily the entire Gregorian month. Gregorian month loading now probes every 14 days plus the final date, merges the responses, and verifies that every requested Gregorian day is present. Successful responses are cached for five minutes, and simultaneous requests for the same URL share one in-flight request.
2. **Global Miqaat discovery** — Search probes the supported 2026–2035 range every 28 days plus an explicit request for 2035-12-31. It merges and deduplicates dated Miqaats, verifies coverage of all 3,652 Gregorian dates, and only then caches the completed index. A missing date prevents the index from being marked complete.
2. **Data validation** — date strings are validated; malformed month payloads fail explicitly; every requested Gregorian date must be present; boundary dates are cross-checked against the conversion endpoints; miqaats are attached only when both Gregorian and Bohra dates match.
3. **Automated tests** — coverage includes calendar month assembly, the January 2033 boundary case where four date probes are needed to span three API windows, correct event association, incomplete month rejection, global search coverage, deduplication, and invalid month arguments.
4. **Performance** — repeated annual/monthly loads can reuse cached results and concurrent requests are deduplicated.
5. **Documentation** — live checks and known verification gaps are recorded in README and here.

## Verification evidence currently available

The project owner supplied live API responses showing:

- 2026-11-28 converts to 1448-06-19 and converts back to 2026-11-28.
- 2020-01-01 converts to 1441-05-06.
- 2030-01-01 converts to 1451-08-26.
- 1448-09-01 converts to 2027-02-06.
- A calendar response for 2026-11-28 includes a `days` collection and a month-level miqaat collection.
- For January 2033, requests for 2033-01-01, 2033-01-02, and 2033-01-31 returned different date windows: 2032-12-03–2033-01-01, 2033-01-02–2033-01-30, and 2033-01-31–2033-03-01 respectively. This demonstrates why a Gregorian month cannot be assembled from only its first and last date requests.
- The month-specific miqaat endpoint returns the event list.

These are sample checks only. They do not certify every day or miqaat in the target decade.

## Outstanding audit items

- Independently compare dates against an authoritative Bohra calendar source, not just the same API's reverse conversion.
- Audit all months in 2026–2035 for missing/duplicate miqaats and date mismatches.
- Record and resolve upstream metadata inconsistencies only after source confirmation. One sample location record had conflicting place metadata.
- Verify browser CORS and deployment behavior from the intended hosting origin.
- Re-run the full automated suite and production build in the user's project environment before merging this release.

## Important technical note

The adapter expects the date endpoint to expose `data.days` and a month-level miqaat array (`miqaats` or `miqats`). It does not assume a response corresponds to a Gregorian month. Gregorian month loading and global search both verify date coverage before treating results as complete. If the upstream response schema changes or a date is missing, the adapter raises a visible error rather than rendering an incomplete or invented calendar.
