# Dawoodi Bohra Calendar

A React + TypeScript + Vite application for a responsive Dawoodi Bohra calendar. The calendar supports Gregorian-first and Hijri-first browsing, date conversion, and miqaat listings.

## Current scope

- Gregorian-first and Hijri-first monthly browsing.
- Annual overview in either calendar system.
- Miqaat list and event search.
- Gregorian ↔ Hijri date converter.
- Month/year navigation without a hard-coded 2026–2035 limit.
- API response caching for the browser session.
- Does not invent dates when the API is unavailable.

## Internal source and integration notes

The primary upstream data source is Mumineen.org. Its documented public endpoints are:

- `GET /api/v1/convert/to-hijri/{gregorian-date}`
- `GET /api/v1/convert/to-gregorian/{hijri-date}`
- `GET /api/v1/calendar/{date}`
- `GET /api/v1/calendar/{hijri-date}/miqaat`

The conversion endpoint's documented response shape is `{ "data": { "date": "...", "date_formatted": "...", "date_formatted_long": "..." } }`. The miqaat endpoint's documented sample contains `name`, `hijri_date`, `gregorian_date`, `type`, `location`, `year`, and link fields.

**Not yet verified:** this environment could inspect the API documentation but could not make live requests to the API host. The calendar endpoint's complete month-response shape and browser CORS behavior therefore still need a live integration check. The current adapter uses the documented conversion and miqaat endpoints and defensively parses common event containers. It intentionally displays an error rather than fabricated dates if a request fails.

## Run locally

```bash
npm install
cp .env.example .env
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
