import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tag, Utensils } from 'lucide-react';
import { CATEGORIES, CATEGORY_OPTIONS, categoryIcon, todayLocal } from './categories';

describe('categories', () => {
  it('lists the categories the server accepts', () => {
    expect(CATEGORIES).toEqual(['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Other']);
  });

  it('builds one select option per category with its icon', () => {
    expect(CATEGORY_OPTIONS).toHaveLength(CATEGORIES.length);
    expect(CATEGORY_OPTIONS[0]).toEqual({ value: 'Food', label: 'Food', icon: Utensils });
  });

  it('falls back to the tag icon for unknown categories', () => {
    expect(categoryIcon('Food')).toBe(Utensils);
    expect(categoryIcon('Travel')).toBe(Tag);
    expect(categoryIcon(undefined)).toBe(Tag);
  });
});

describe('todayLocal', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses the local calendar day, not UTC', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 5, 23, 45));
    expect(todayLocal()).toBe('2026-03-05');
  });
});
