import type { ApiEnvelope, CalendarDay, Miqaat } from './types';

const API = (import.meta.env.VITE_MUMINEEN_API || 'https://mumineen.org/api/v1').replace(/\/$/, '');
const CACHE_TTL_MS = 5 * 60 * 1000;
type CacheEntry = { expiresAt: number; value: unknown };
const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();
const PERSISTENT_CACHE = 'bohraday-public-calendar-v1';
const MAX_PERSISTED_RESPONSES = 150;
const SEARCH_INDEX_CACHE = 'bohraday-miqaat-search-v1';
const SEARCH_INDEX_KEY = `${API}/search-index/2026-2035-v2`;

async function readPersistentCache(key: string): Promise<unknown | null> {
  if (!('caches' in globalThis)) return null;
  try {
    const cache = await caches.open(PERSISTENT_CACHE);
    const response = await cache.match(key);
    if (!response) return null;
    const value = await response.clone().json();
    // Cache API preserves insertion order; delete + put moves a hit to newest.
    await cache.delete(key);
    await cache.put(key, response);
    return value;
  } catch {
    return null;
  }
}

async function writePersistentCache(key: string, value: unknown): Promise<void> {
  if (!('caches' in globalThis)) return;
  try {
    const cache = await caches.open(PERSISTENT_CACHE);
    await cache.put(key, new Response(JSON.stringify(value), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    }));
    const keys = await cache.keys();
    if (keys.length > MAX_PERSISTED_RESPONSES) {
      for (const request of keys.slice(0, keys.length - MAX_PERSISTED_RESPONSES)) {
        await cache.delete(request);
      }
    }
  } catch {
    // Persistent caching is an enhancement; it must never break online calendar use.
  }
}

async function getJson<T>(path: string): Promise<T> {
  const key = `${API}/${path}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value as T;
  if (cached) cache.delete(key);
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const request = (async () => {
    let response: Response;
    try {
      response = await fetch(key, { headers: { Accept: 'application/json' } });
    } catch (networkError) {
      const persisted = await readPersistentCache(key);
      if (persisted !== null) {
        cache.set(key, { value: persisted, expiresAt: Date.now() + CACHE_TTL_MS });
        return persisted as T;
      }
      throw networkError;
    }
    if (!response.ok) throw new Error(`Calendar data service returned HTTP ${response.status}.`);
    let json: unknown;
    try { json = await response.json(); }
    catch { throw new Error('Calendar data service returned invalid JSON.'); }
    cache.set(key, { value: json, expiresAt: Date.now() + CACHE_TTL_MS });
    void writePersistentCache(key, json);
    return json as T;
  })();
  inFlight.set(key, request);
  try { return await request; }
  finally { inFlight.delete(key); }
}

export function clearCalendarCache(): void {
  cache.clear();
}

export function isoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isIsoDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

export async function convertGregorianToHijri(date: string): Promise<{ date: string; formatted?: string }> {
  const result = await getJson<ApiEnvelope<{ date: string; date_formatted?: string; date_formatted_long?: string }>>(
    `convert/to-hijri/${date}`,
  );
  if (!result.data?.date || !/^\d{4}-\d{2}-\d{2}$/.test(result.data.date)) {
    throw new Error('The calendar data service did not return a valid Bohra date.');
  }
  return { date: result.data.date, formatted: result.data.date_formatted_long || result.data.date_formatted };
}

export async function convertHijriToGregorian(date: string): Promise<{ date: string; formatted?: string }> {
  const result = await getJson<ApiEnvelope<{ date: string; date_formatted?: string; date_formatted_long?: string }>>(
    `convert/to-gregorian/${date}`,
  );
  if (!result.data?.date || !isIsoDate(result.data.date)) {
    throw new Error('The calendar data service did not return a valid Gregorian date.');
  }
  return { date: result.data.date, formatted: result.data.date_formatted_long || result.data.date_formatted };
}

function parseMiqaats(value: unknown): Miqaat[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    if (!isRecord(item) || typeof item.name !== 'string' || !item.name.trim()) return [];
    if (!isIsoDate(item.hijri_date) || !isIsoDate(item.gregorian_date)) return [];
    return [item as unknown as Miqaat];
  });
}

function parseCalendarMonth(value: unknown): { days: CalendarDay[]; miqaats: Miqaat[] } {
  const envelope = isRecord(value) && isRecord(value.data) ? value.data : value;
  if (!isRecord(envelope)) throw new Error('Calendar data service returned an unexpected month response.');
  const rawDays = envelope.days;
  if (!Array.isArray(rawDays) || rawDays.length === 0) {
    throw new Error('Calendar data service returned no daily dates for the requested month.');
  }
  const miqaats = parseMiqaats(envelope.miqaats ?? envelope.miqats ?? envelope.miqaats_list ?? envelope.events);
  const days = rawDays.flatMap(raw => {
    if (!isRecord(raw)) return [];
    const gregorianDate = raw.gregorian_date;
    const hijriDate = raw.hijri_date;
    if (!isIsoDate(gregorianDate) || !isIsoDate(hijriDate)) return [];
    const formatted = raw.hijri_date_formatted_long ?? raw.date_formatted_long ?? raw.hijri_formatted;
    return [{
      gregorianDate,
      hijriDate,
      ...(typeof formatted === 'string' ? { hijriFormatted: formatted } : {}),
      miqaats: miqaats.filter(event => event.gregorian_date === gregorianDate && event.hijri_date === hijriDate),
    }];
  });
  if (days.length !== rawDays.length) {
    throw new Error('Calendar data service returned one or more malformed daily dates.');
  }
  return { days, miqaats };
}

async function getCalendarMonthForDate(gregorianDate: string): Promise<{ days: CalendarDay[]; miqaats: Miqaat[] }> {
  const response = await getJson<unknown>(`calendar/${gregorianDate}?greg=true`);
  return parseCalendarMonth(response);
}

/**
 * Load a Gregorian month from the upstream date endpoint. The endpoint returns
 * the complete Bohra/Hijri month containing a requested date, which may cover
 * only one edge of a Gregorian month. Probe every 14 days (and the final date)
 * so every intersecting Hijri month is represented, then verify full coverage.
 */
export async function getGregorianMonth(year: number, monthIndex: number): Promise<CalendarDay[]> {
  if (!Number.isInteger(year) || !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    throw new Error('A valid Gregorian year and month are required.');
  }
  const first = isoDate(new Date(year, monthIndex, 1));
  const last = isoDate(new Date(year, monthIndex + 1, 0));
  const expectedDays = new Date(year, monthIndex + 1, 0).getDate();
  const probeDates = Array.from({ length: Math.ceil(expectedDays / 14) }, (_, index) =>
    isoDate(new Date(year, monthIndex, 1 + index * 14)),
  );
  if (probeDates[probeDates.length - 1] !== last) probeDates.push(last);
  const [firstHijri, lastHijri] = await Promise.all([
    convertGregorianToHijri(first),
    last === first ? Promise.resolve(null) : convertGregorianToHijri(last),
  ]);
  const monthResponses = await Promise.all(probeDates.map(getCalendarMonthForDate));
  const byGregorianDate = new Map<string, CalendarDay>();
  for (const response of monthResponses) {
    for (const day of response.days) {
      const existing = byGregorianDate.get(day.gregorianDate);
      if (existing && existing.hijriDate !== day.hijriDate) {
        throw new Error(`Conflicting Bohra date returned for ${day.gregorianDate}.`);
      }
      byGregorianDate.set(day.gregorianDate, day);
    }
  }
  const result: CalendarDay[] = [];
  for (let day = 1; day <= expectedDays; day++) {
    const date = isoDate(new Date(year, monthIndex, day));
    const found = byGregorianDate.get(date);
    if (!found) throw new Error(`Calendar data service did not include ${date} in its month response.`);
    result.push(found);
  }
  if (result[0].hijriDate !== firstHijri.date || (lastHijri && result[result.length - 1].hijriDate !== lastHijri.date)) {
    throw new Error('The full-month calendar and date-conversion endpoints disagree. Please retry later.');
  }
  return result;
}


/**
 * Fetch the complete supported Gregorian range for discovery search.
 *
 * The upstream `calendar/{date}?greg=true` endpoint returns the Bohra/Hijri
 * month containing the requested date, not a Gregorian month. Consequently,
 * Gregorian month-start requests can leave gaps (especially when a Gregorian
 * month begins on the final day of a Hijri month). Probe every 28 days instead:
 * each response should overlap the next, and we independently verify that
 * every Gregorian date in the supported range was actually returned before
 * marking the index complete.
 */
const SEARCH_START = '2026-01-01';
const SEARCH_END = '2035-12-31';
const SEARCH_PROBE_INTERVAL_DAYS = 28;

function addIsoDays(value: string, days: number): string {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function daysBetweenIso(start: string, end: string): number {
  const toUtc = (value: string) => {
    const [year, month, day] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(end) - toUtc(start)) / 86_400_000);
}

const SEARCH_PROBES = (() => {
  const dates: string[] = [];
  for (let date = SEARCH_START; date <= SEARCH_END; date = addIsoDays(date, SEARCH_PROBE_INTERVAL_DAYS)) {
    dates.push(date);
  }
  if (dates[dates.length - 1] !== SEARCH_END) dates.push(SEARCH_END);
  return dates;
})();

let miqaatSearchIndexPromise: Promise<Miqaat[]> | null = null;
let miqaatSearchCompleted = 0;
const miqaatSearchProgressListeners = new Set<(completed: number, total: number) => void>();

export function loadMiqaatSearchIndex(
  onProgress?: (completed: number, total: number) => void,
): Promise<Miqaat[]> {
  const total = SEARCH_PROBES.length;
  if (onProgress) {
    miqaatSearchProgressListeners.add(onProgress);
    onProgress(miqaatSearchCompleted, total);
  }
  if (miqaatSearchIndexPromise) {
    return miqaatSearchIndexPromise.finally(() => {
      if (onProgress) miqaatSearchProgressListeners.delete(onProgress);
    });
  }
  miqaatSearchCompleted = 0;
  miqaatSearchIndexPromise = (async () => {
    if ('caches' in globalThis) {
      try {
        const stored = await (await caches.open(SEARCH_INDEX_CACHE)).match(SEARCH_INDEX_KEY);
        if (stored) {
          const saved = await stored.json();
          if (Array.isArray(saved)) {
            miqaatSearchCompleted = total;
            for (const listener of miqaatSearchProgressListeners) listener(total, total);
            return saved as Miqaat[];
          }
        }
      } catch {
        // A corrupt or unavailable saved index is rebuilt from the calendar API.
      }
    }

    const responses: Array<{ days: CalendarDay[]; miqaats: Miqaat[] } | undefined> = new Array(total);
    let next = 0;
    let completed = 0;
    const worker = async () => {
      while (true) {
        const index = next++;
        if (index >= total) return;
        const probeDate = SEARCH_PROBES[index];
        const response = await getCalendarMonthForDate(probeDate);
        if (!response.days.some(day => day.gregorianDate === probeDate)) {
          throw new Error(`Calendar data service did not return the requested date ${probeDate}.`);
        }
        responses[index] = response;
        completed += 1;
        miqaatSearchCompleted = completed;
        for (const listener of miqaatSearchProgressListeners) listener(completed, total);
      }
    };

    try {
      await Promise.all(Array.from({ length: 3 }, () => worker()));

      // Merge every returned daily date and detect contradictory API responses.
      const coveredDays = new Map<string, CalendarDay>();
      const uniqueMiqaats = new Map<string, Miqaat>();
      for (const response of responses) {
        if (!response) throw new Error('Global Miqaat search did not finish all calendar requests.');
        for (const day of response.days) {
          if (day.gregorianDate < SEARCH_START || day.gregorianDate > SEARCH_END) continue;
          const existing = coveredDays.get(day.gregorianDate);
          if (existing && existing.hijriDate !== day.hijriDate) {
            throw new Error(`Calendar data service returned conflicting Bohra dates for ${day.gregorianDate}.`);
          }
          coveredDays.set(day.gregorianDate, day);
        }
        for (const event of response.miqaats) {
          if (event.gregorian_date < SEARCH_START || event.gregorian_date > SEARCH_END) continue;
          const key = `${event.name}|${event.hijri_date}|${event.gregorian_date}`;
          if (!uniqueMiqaats.has(key)) uniqueMiqaats.set(key, event);
        }
      }

      // Never cache or report a complete index unless every day is covered.
      const expectedDayCount = daysBetweenIso(SEARCH_START, SEARCH_END) + 1;
      if (coveredDays.size !== expectedDayCount) {
        for (let offset = 0; offset < expectedDayCount; offset += 1) {
          const date = addIsoDays(SEARCH_START, offset);
          if (!coveredDays.has(date)) {
            throw new Error(`Calendar data service did not provide ${date}; global search is incomplete.`);
          }
        }
      }

      const index = [...uniqueMiqaats.values()].sort((a, b) =>
        a.gregorian_date.localeCompare(b.gregorian_date) || a.name.localeCompare(b.name),
      );
      if ('caches' in globalThis) {
        try {
          const searchCache = await caches.open(SEARCH_INDEX_CACHE);
          await searchCache.put(SEARCH_INDEX_KEY, new Response(JSON.stringify(index), {
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          }));
        } catch {
          // Search remains usable online if persistent index storage is unavailable.
        }
      }
      return index;
    } catch (error) {
      miqaatSearchIndexPromise = null;
      throw error;
    }
  })();
  return miqaatSearchIndexPromise.finally(() => {
    if (onProgress) miqaatSearchProgressListeners.delete(onProgress);
  });
}
