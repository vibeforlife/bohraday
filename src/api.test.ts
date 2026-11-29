import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearCalendarCache, getGregorianMonth, isoDate } from './api';

describe('isoDate', () => {
  it('formats local dates as YYYY-MM-DD', () => {
    expect(isoDate(new Date(2026, 0, 2))).toBe('2026-01-02');
  });
});

describe('getGregorianMonth', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearCalendarCache();
  });

  it('loads the full-month endpoint, validates conversions, and returns only requested dates', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
      const url = String(input);
      if (url.endsWith('/convert/to-hijri/2026-11-01')) {
        return Response.json({ data: { date: '1448-05-22' } });
      }
      if (url.endsWith('/convert/to-hijri/2026-11-30')) {
        return Response.json({ data: { date: '1448-06-22' } });
      }
      if (url.endsWith('/calendar/2026-11-01?greg=true')) {
        return Response.json({ data: { days: Array.from({ length: 8 }, (_, i) => ({
          gregorian_date: `2026-11-${String(i + 1).padStart(2, '0')}`,
          hijri_date: `1448-05-${String(22 + i).padStart(2, '0')}`,
        })), miqaats: [
          { name: 'Test Miqaat', hijri_date: '1448-05-22', gregorian_date: '2026-11-01' },
        ] } });
      }
      if (url.endsWith('/calendar/2026-11-30?greg=true')) {
        return Response.json({ data: { days: Array.from({ length: 22 }, (_, i) => ({
          gregorian_date: `2026-11-${String(i + 9).padStart(2, '0')}`,
          hijri_date: `1448-06-${String(i + 1).padStart(2, '0')}`,
        })), miqaats: [] } });
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    const days = await getGregorianMonth(2026, 10);
    expect(days).toHaveLength(30);
    expect(days[0].gregorianDate).toBe('2026-11-01');
    expect(days[0].miqaats.map(event => event.name)).toEqual(['Test Miqaat']);
    expect(days[29].gregorianDate).toBe('2026-11-30');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('fails rather than returning a partial month when a date is missing', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
      const url = String(input);
      if (url.endsWith('/convert/to-hijri/2026-11-01')) return Response.json({ data: { date: '1448-05-22' } });
      if (url.endsWith('/convert/to-hijri/2026-11-30')) return Response.json({ data: { date: '1448-06-22' } });
      if (url.endsWith('/calendar/2026-11-01?greg=true')) return Response.json({ data: { days: [{ gregorian_date: '2026-11-01', hijri_date: '1448-05-22' }], miqaats: [] } });
      if (url.endsWith('/calendar/2026-11-30?greg=true')) return Response.json({ data: { days: [{ gregorian_date: '2026-11-30', hijri_date: '1448-06-22' }], miqaats: [] } });
      throw new Error(`Unexpected request: ${url}`);
    });
    await expect(getGregorianMonth(2026, 10)).rejects.toThrow('did not include 2026-11-02');
  });

  it('rejects invalid month arguments', async () => {
    await expect(getGregorianMonth(2026, 12)).rejects.toThrow('valid Gregorian year and month');
  });
});
