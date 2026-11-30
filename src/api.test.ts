import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearCalendarCache, getGregorianMonth, isoDate, loadMiqaatSearchIndex } from './api';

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

  it('assembles a Gregorian month from date windows and validates conversions', async () => {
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
      if (url.endsWith('/calendar/2026-11-15?greg=true') || url.endsWith('/calendar/2026-11-29?greg=true') || url.endsWith('/calendar/2026-11-30?greg=true')) {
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
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('covers Gregorian January 2033 across three separate Hijri-month responses', async () => {
    const dateRange = (start: string, end: string) => {
      const dates: string[] = [];
      for (let value = new Date(`${start}T00:00:00Z`); value <= new Date(`${end}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + 1)) {
        dates.push(value.toISOString().slice(0, 10));
      }
      return dates;
    };
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
      const url = String(input);
      if (url.endsWith('/convert/to-hijri/2033-01-01')) return Response.json({ data: { date: '1454-01-01' } });
      if (url.endsWith('/convert/to-hijri/2033-01-31')) return Response.json({ data: { date: '1454-02-01' } });
      let range: string[];
      if (url.endsWith('/calendar/2033-01-01?greg=true')) range = dateRange('2032-12-03', '2033-01-01');
      else if (url.endsWith('/calendar/2033-01-15?greg=true') || url.endsWith('/calendar/2033-01-29?greg=true')) range = dateRange('2033-01-02', '2033-01-30');
      else if (url.endsWith('/calendar/2033-01-31?greg=true')) range = dateRange('2033-01-31', '2033-03-01');
      else throw new Error(`Unexpected request: ${url}`);
      return Response.json({ data: { days: range.map(gregorian_date => ({
        gregorian_date,
        hijri_date: gregorian_date === '2033-01-01' ? '1454-01-01' : gregorian_date === '2033-01-31' ? '1454-02-01' : '1454-01-15',
      })), miqaats: [] } });
    });

    const days = await getGregorianMonth(2033, 0);
    expect(days).toHaveLength(31);
    expect(days[0].gregorianDate).toBe('2033-01-01');
    expect(days[1].gregorianDate).toBe('2033-01-02');
    expect(days[30].gregorianDate).toBe('2033-01-31');
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('fails rather than returning a partial month when probe windows leave a date missing', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
      const url = String(input);
      if (url.endsWith('/convert/to-hijri/2026-11-01')) return Response.json({ data: { date: '1448-05-22' } });
      if (url.endsWith('/convert/to-hijri/2026-11-30')) return Response.json({ data: { date: '1448-06-22' } });
      if (url.endsWith('/calendar/2026-11-01?greg=true')) return Response.json({ data: { days: [{ gregorian_date: '2026-11-01', hijri_date: '1448-05-22' }], miqaats: [] } });
      if (url.endsWith('/calendar/2026-11-15?greg=true')) return Response.json({ data: { days: [{ gregorian_date: '2026-11-15', hijri_date: '1448-06-06' }], miqaats: [] } });
      if (url.endsWith('/calendar/2026-11-29?greg=true')) return Response.json({ data: { days: [{ gregorian_date: '2026-11-29', hijri_date: '1448-06-20' }], miqaats: [] } });
      if (url.endsWith('/calendar/2026-11-30?greg=true')) return Response.json({ data: { days: [{ gregorian_date: '2026-11-30', hijri_date: '1448-06-22' }], miqaats: [] } });
      throw new Error(`Unexpected request: ${url}`);
    });
    await expect(getGregorianMonth(2026, 10)).rejects.toThrow('did not include 2026-11-02');
  });

  it('rejects invalid month arguments', async () => {
    await expect(getGregorianMonth(2026, 12)).rejects.toThrow('valid Gregorian year and month');
  });
});


describe('loadMiqaatSearchIndex', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    clearCalendarCache();
  });

  it('rejects a probe response that omits the requested date', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ data: {
      days: [{ gregorian_date: '2026-01-02', hijri_date: '1447-01-02' }],
      miqaats: [],
    } }));

    await expect(loadMiqaatSearchIndex()).rejects.toThrow('did not return the requested date 2026-01-01');
  });

  it('does not mark the index complete when probe windows leave a date gap', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
      const url = new URL(String(input));
      const match = url.pathname.match(/\/calendar\/(\d{4}-\d{2}-\d{2})$/);
      if (!match) throw new Error(`Unexpected request: ${url}`);
      return Response.json({ data: { days: [{
        gregorian_date: match[1], hijri_date: '1447-01-01',
      }], miqaats: [] } });
    });

    await expect(loadMiqaatSearchIndex()).rejects.toThrow('did not provide 2026-01-02');
  });

  it('covers the complete decade using overlapping date windows and deduplicates Miqaats', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
      const url = new URL(String(input));
      const match = url.pathname.match(/\/calendar\/(\d{4}-\d{2}-\d{2})$/);
      if (!match) throw new Error(`Unexpected request: ${url}`);
      const probe = match[1];
      const [year, month, day] = probe.split('-').map(Number);
      const start = new Date(Date.UTC(year, month - 1, day));
      const days = Array.from({ length: 30 }, (_, offset) => {
        const date = new Date(start);
        date.setUTCDate(date.getUTCDate() + offset);
        const gregorianDate = date.toISOString().slice(0, 10);
        return { gregorian_date: gregorianDate, hijri_date: gregorianDate };
      });
      const ashuraDate = '2026-01-29';
      const includesAshura = days.some(item => item.gregorian_date === ashuraDate);
      return Response.json({ data: {
        days,
        miqaats: includesAshura ? [{
          name: 'Yawme Ashura', hijri_date: ashuraDate, gregorian_date: ashuraDate,
        }] : [],
      } });
    });

    const progress: Array<[number, number]> = [];
    const results = await loadMiqaatSearchIndex((completed, total) => progress.push([completed, total]));

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ name: 'Yawme Ashura', gregorian_date: '2026-01-29' });
    expect(progress.at(-1)).toEqual([132, 132]);
    expect(fetchMock).toHaveBeenCalledTimes(132);
  });
});
