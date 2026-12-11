import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MIN_MONTH, addMonths, currentMonth, monthLong, monthName, monthShort } from './months';

describe('currentMonth', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('formats the local month as yyyy-MM', () => {
    vi.setSystemTime(new Date(2026, 11, 10, 9, 30));
    expect(currentMonth()).toBe('2026-12');
  });

  it('pads single-digit months', () => {
    vi.setSystemTime(new Date(2026, 0, 31, 23, 59));
    expect(currentMonth()).toBe('2026-01');
  });
});

describe('addMonths', () => {
  it('moves forward and back within a year', () => {
    expect(addMonths('2026-06', 1)).toBe('2026-07');
    expect(addMonths('2026-06', -2)).toBe('2026-04');
  });

  it('crosses year boundaries', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-03', -15)).toBe('2024-12');
  });

  it('returns the same month for zero', () => {
    expect(addMonths('2026-05', 0)).toBe('2026-05');
  });
});

describe('month labels', () => {
  it('give the long, short and full names', () => {
    expect(monthName('2026-12')).toBe(new Date(2026, 11, 1).toLocaleString(undefined, { month: 'long' }));
    expect(monthShort('2026-02')).toBe(new Date(2026, 1, 1).toLocaleString(undefined, { month: 'short' }));
    expect(monthLong('2026-12')).toContain('2026');
  });
});

describe('MIN_MONTH', () => {
  it('compares as a string against later months', () => {
    expect('1999-12' < MIN_MONTH).toBe(true);
    expect('2000-01' >= MIN_MONTH).toBe(true);
  });
});
