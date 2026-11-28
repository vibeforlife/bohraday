import { describe, expect, it } from 'vitest';
import { isoDate } from './api';

describe('isoDate', () => {
  it('formats local dates as YYYY-MM-DD', () => {
    expect(isoDate(new Date(2026, 0, 2))).toBe('2026-01-02');
  });
});