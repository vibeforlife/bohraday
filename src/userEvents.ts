import {
  addDoc, collection, deleteDoc, doc, getDocs, orderBy, query, serverTimestamp, updateDoc,
} from 'firebase/firestore';
import { db } from './firebase';

export type RepeatRule = 'none' | 'gregorian-yearly' | 'bohra-yearly' | 'both-yearly';
export type UserEvent = {
  id: string;
  title: string;
  notes: string;
  gregorianDate: string;
  bohraDate: string;
  repeat: RepeatRule;
  color: string;
  createdAt?: unknown;
  updatedAt?: unknown;
};

const eventsRef = (uid: string) => collection(db, 'users', uid, 'events');

export async function listUserEvents(uid: string): Promise<UserEvent[]> {
  const snapshot = await getDocs(query(eventsRef(uid), orderBy('gregorianDate', 'asc')));
  return snapshot.docs.map(item => ({ id: item.id, ...item.data() } as UserEvent));
}

export async function saveUserEvent(uid: string, event: Omit<UserEvent, 'id' | 'createdAt' | 'updatedAt'>, id?: string): Promise<void> {
  const payload = { ...event, updatedAt: serverTimestamp() };
  if (id) {
    await updateDoc(doc(db, 'users', uid, 'events', id), payload);
  } else {
    await addDoc(eventsRef(uid), { ...payload, createdAt: serverTimestamp() });
  }
}

export async function removeUserEvent(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'events', id));
}

export function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function exportEventsCsv(events: UserEvent[]): string {
  const header = ['title', 'gregorianDate', 'bohraDate', 'repeat', 'color', 'notes'];
  return [header.join(','), ...events.map(event =>
    [event.title, event.gregorianDate, event.bohraDate, event.repeat, event.color, event.notes].map(csvEscape).join(',')
  )].join('\n');
}

export function parseEventsCsv(text: string): Array<Omit<UserEvent, 'id' | 'createdAt' | 'updatedAt'>> {
  // RFC-4180-style parser supporting quoted commas, quotes and newlines.
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field.length === 0) quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (quoted) throw new Error('CSV contains an unterminated quoted field.');
  if (field.length || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row); }
  if (!rows.length) return [];
  const headers = rows.shift()!.map(x => x.trim());
  const required = ['title', 'gregorianDate', 'bohraDate'];
  if (!required.every(name => headers.includes(name))) throw new Error('CSV must contain title, gregorianDate and bohraDate columns.');
  return rows.filter(r => r.some(Boolean)).map((values, index) => {
    const record = Object.fromEntries(headers.map((h, i) => [h, values[i] ?? '']));
    if (!record.title.trim()) throw new Error(`CSV row ${index + 2} has no title.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(record.gregorianDate)) throw new Error(`CSV row ${index + 2} has an invalid Gregorian date.`);
    if (!/^\d{3,4}-\d{2}-\d{2}$/.test(record.bohraDate)) throw new Error(`CSV row ${index + 2} has an invalid Bohra date.`);
    const repeat = (record.repeat || 'none') as RepeatRule;
    if (!['none', 'gregorian-yearly', 'bohra-yearly', 'both-yearly'].includes(repeat)) throw new Error(`CSV row ${index + 2} has an invalid repeat rule.`);
    return { title: record.title.trim(), gregorianDate: record.gregorianDate, bohraDate: record.bohraDate, repeat, color: record.color || '#c8a96a', notes: record.notes || '' };
  });
}

export type EventDateConverter = (date: string) => Promise<{ date: string }>;

/**
 * Expand recurring personal events into the visible Gregorian years.
 * Bohra-year recurrences are resolved through the calendar conversion API;
 * no arithmetic Hijri-year approximation is used.
 */
export async function expandUserEventOccurrences(
  events: UserEvent[],
  years: number[],
  visibleDates: Set<string>,
  convertGregorianToBohra: EventDateConverter,
  convertBohraToGregorian: EventDateConverter,
): Promise<Array<{ event: UserEvent; date: string }>> {
  const occurrences = new Map<string, { event: UserEvent; date: string }>();
  const sortedYears = [...new Set(years)].sort((a, b) => a - b);

  for (const event of events) {
    for (const year of sortedYears) {
      if (event.repeat === 'none') {
        if (event.gregorianDate.startsWith(`${year}-`) && visibleDates.has(event.gregorianDate)) {
          occurrences.set(`${event.id}|${event.gregorianDate}`, { event, date: event.gregorianDate });
        }
        continue;
      }

      if (event.repeat === 'gregorian-yearly' || event.repeat === 'both-yearly') {
        const [, month, day] = event.gregorianDate.split('-').map(Number);
        const candidate = new Date(year, month - 1, day);
        if (candidate.getFullYear() === year && candidate.getMonth() === month - 1 && candidate.getDate() === day) {
          const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          if (visibleDates.has(date)) occurrences.set(`${event.id}|${date}`, { event, date });
        }
      }

      if (event.repeat === 'bohra-yearly' || event.repeat === 'both-yearly') {
        try {
          const [start, end] = await Promise.all([
            convertGregorianToBohra(`${year}-01-01`),
            convertGregorianToBohra(`${year}-12-31`),
          ]);
          const firstBohraYear = Number(start.date.slice(0, 4));
          const lastBohraYear = Number(end.date.slice(0, 4));
          const [, month, day] = event.bohraDate.split('-').map(Number);
          for (let bohraYear = firstBohraYear - 1; bohraYear <= lastBohraYear + 1; bohraYear++) {
            try {
              const converted = await convertBohraToGregorian(
                `${bohraYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
              );
              if (converted.date.startsWith(`${year}-`) && visibleDates.has(converted.date)) {
                occurrences.set(`${event.id}|${converted.date}`, { event, date: converted.date });
              }
            } catch {
              // A Bohra date that does not exist in a particular year is skipped.
            }
          }
        } catch {
          // A temporary conversion failure must not suppress Gregorian recurrences.
        }
      }
    }
  }

  return [...occurrences.values()].sort((a, b) => a.date.localeCompare(b.date));
}
