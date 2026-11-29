import { describe, expect, it, vi } from 'vitest';
vi.mock('./firebase', () => ({ db: {} }));
import { expandUserEventOccurrences, exportEventsCsv, parseEventsCsv } from './userEvents';
import type { UserEvent } from './userEvents';

const event = (overrides: Partial<UserEvent> = {}): UserEvent => ({
  id: 'event-1', title: 'Family gathering', notes: '', gregorianDate: '2026-11-28',
  bohraDate: '1448-06-19', repeat: 'none', color: '#c8a96a', ...overrides,
});

describe('personal event recurrence', () => {
  it('uses the exact Gregorian date for non-recurring events', async () => {
    const result = await expandUserEventOccurrences(
      [event()], [2026, 2027], new Set(['2026-11-28']),
      async date => ({ date: date === '2026-01-01' ? '1448-07-01' : '1449-06-30' }),
      async date => ({ date }),
    );
    expect(result.map(item => item.date)).toEqual(['2026-11-28']);
  });

  it('expands Gregorian yearly events and skips invalid dates such as non-leap February 29', async () => {
    const result = await expandUserEventOccurrences(
      [event({ gregorianDate: '2024-02-29', repeat: 'gregorian-yearly' })],
      [2025, 2028], new Set(['2025-02-28', '2028-02-29']),
      async date => ({ date }), async date => ({ date }),
    );
    expect(result.map(item => item.date)).toEqual(['2028-02-29']);
  });

  it('resolves Bohra-year recurrences through the supplied calendar conversion', async () => {
    const toBohra = vi.fn(async (date: string) => ({ date: date.endsWith('01-01') ? '1448-07-01' : '1449-06-30' }));
    const toGregorian = vi.fn(async (date: string) => {
      if (date === '1448-06-19') return { date: '2026-11-28' };
      throw new Error('That Bohra date is not valid in this test year.');
    });
    const result = await expandUserEventOccurrences(
      [event({ repeat: 'bohra-yearly' })], [2026], new Set(['2026-11-28']), toBohra, toGregorian,
    );
    expect(result.map(item => item.date)).toEqual(['2026-11-28']);
    expect(toGregorian).toHaveBeenCalledWith('1448-06-19');
  });

  it('deduplicates coincident Gregorian and Bohra occurrences for both-yearly events', async () => {
    const result = await expandUserEventOccurrences(
      [event({ repeat: 'both-yearly' })], [2026], new Set(['2026-11-28']),
      async date => ({ date: date.endsWith('01-01') ? '1448-07-01' : '1449-06-30' }),
      async date => date === '1448-06-19' ? { date: '2026-11-28' } : Promise.reject(new Error('invalid date')),
    );
    expect(result).toHaveLength(1);
  });
});

describe('personal event CSV', () => {
  it('round-trips both mandatory calendar dates', () => {
    const original = event();
    const csv = exportEventsCsv([original]);
    const parsed = parseEventsCsv(csv);
    expect(parsed[0]).toMatchObject({
      title: original.title, gregorianDate: original.gregorianDate,
      bohraDate: original.bohraDate, repeat: original.repeat, color: original.color,
    });
  });

  it('rejects rows missing either calendar date', () => {
    expect(() => parseEventsCsv('title,gregorianDate,bohraDate\nBirthday,2026-11-28,')).toThrow('invalid Bohra date');
  });
});
