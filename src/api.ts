import type { ApiEnvelope, CalendarDay, Miqaat } from './types';

const API = (import.meta.env.VITE_MUMINEEN_API || 'https://mumineen.org/api/v1').replace(/\/$/, '');
const CACHE_TTL_MS = 5 * 60 * 1000;
type CacheEntry = { expiresAt: number; value: unknown };
const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();

async function getJson<T>(path: string): Promise<T> {
  const key = `${API}/${path}`;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value as T;
  if (cached) cache.delete(key);
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const request = (async () => {
    const response = await fetch(key, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Calendar data service returned HTTP ${response.status}.`);
    let json: unknown;
    try { json = await response.json(); }
    catch { throw new Error('Calendar data service returned invalid JSON.'); }
    cache.set(key, { value: json, expiresAt: Date.now() + CACHE_TTL_MS });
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
 * Load a Gregorian month from the upstream full-month calendar endpoint.
 * Only the first and last Gregorian dates are converted to identify the
 * Hijri month(s) intersecting the requested range. Full-month responses are
 * then fetched once per distinct intersecting month and sliced to the range.
 */
export async function getGregorianMonth(year: number, monthIndex: number): Promise<CalendarDay[]> {
  if (!Number.isInteger(year) || !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    throw new Error('A valid Gregorian year and month are required.');
  }
  const first = isoDate(new Date(year, monthIndex, 1));
  const last = isoDate(new Date(year, monthIndex + 1, 0));
  const [firstHijri, lastHijri] = await Promise.all([
    convertGregorianToHijri(first),
    last === first ? Promise.resolve(null) : convertGregorianToHijri(last),
  ]);
  const dates = [first, ...(lastHijri ? [last] : [])];
  const monthResponses = await Promise.all(dates.map(getCalendarMonthForDate));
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
  const expectedDays = new Date(year, monthIndex + 1, 0).getDate();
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
