import type { ApiEnvelope, CalendarDay, Miqaat } from './types';

const API = (import.meta.env.VITE_MUMINEEN_API || 'https://mumineen.org/api/v1').replace(/\/$/, '');
const cache = new Map<string, unknown>();

async function getJson<T>(path: string): Promise<T> {
  const key = `${API}/${path}`;
  if (cache.has(key)) return cache.get(key) as T;
  const response = await fetch(key, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Calendar data service returned HTTP ${response.status}.`);
  const json = await response.json() as T;
  cache.set(key, json);
  return json;
}

export function isoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function convertGregorianToHijri(date: string): Promise<{ date: string; formatted?: string }> {
  const result = await getJson<ApiEnvelope<{ date: string; date_formatted?: string; date_formatted_long?: string }>>(
    `convert/to-hijri/${date}`,
  );
  if (!result.data?.date) throw new Error('The calendar API did not return a Hijri date.');
  return { date: result.data.date, formatted: result.data.date_formatted_long || result.data.date_formatted };
}

export async function convertHijriToGregorian(date: string): Promise<{ date: string; formatted?: string }> {
  const result = await getJson<ApiEnvelope<{ date: string; date_formatted?: string; date_formatted_long?: string }>>(
    `convert/to-gregorian/${date}`,
  );
  if (!result.data?.date) throw new Error('The calendar API did not return a Gregorian date.');
  return { date: result.data.date, formatted: result.data.date_formatted_long || result.data.date_formatted };
}

function collectMiqaats(value: unknown): Miqaat[] {
  if (Array.isArray(value)) return value.filter((x): x is Miqaat => !!x && typeof x === 'object' && 'name' in x);
  if (!value || typeof value !== 'object') return [];
  const obj = value as Record<string, unknown>;
  for (const key of ['miqaats', 'miqaat', 'events', 'data', 'days']) {
    const found = obj[key];
    if (Array.isArray(found)) {
      const nested = found.flatMap(item => collectMiqaats(item));
      if (nested.length) return nested;
    }
  }
  return [];
}

async function getMonthMiqaats(hijriDate: string): Promise<Miqaat[]> {
  const result = await getJson<ApiEnvelope<unknown>>(`calendar/${hijriDate}/miqaat`);
  return collectMiqaats(result.data ?? result);
}

/**
 * Load a Gregorian month using Mumineen.org's conversion service.
 * Conversion is requested once per Gregorian day so the UI does not assume
 * a locally invented Misri epoch or leap-cycle implementation. Results are
 * cached for the browser session; month event data is fetched once per
 * distinct Hijri month.
 */
export async function getGregorianMonth(year: number, monthIndex: number): Promise<CalendarDay[]> {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const dates = Array.from({ length: lastDay }, (_, i) => isoDate(new Date(year, monthIndex, i + 1)));
  const conversions = await Promise.all(dates.map(async gregorianDate => {
    const converted = await convertGregorianToHijri(gregorianDate);
    return { gregorianDate, hijriDate: converted.date, hijriFormatted: converted.formatted };
  }));

  const uniqueHijriMonths = [...new Set(conversions.map(x => x.hijriDate.split('-').slice(0, 2).join('-')))];
  const eventLists = await Promise.all(uniqueHijriMonths.map(async monthKey => {
    const events = await getMonthMiqaats(`${monthKey}-01`);
    return [monthKey, events] as const;
  }));
  const eventsByMonth = new Map(eventLists);

  return conversions.map(day => {
    const [hYear, hMonth] = day.hijriDate.split('-');
    const events = (eventsByMonth.get(`${hYear}-${hMonth}`) || [])
      .filter(event => event.gregorian_date === day.gregorianDate || event.hijri_date === day.hijriDate);
    return { ...day, miqaats: events };
  });
}