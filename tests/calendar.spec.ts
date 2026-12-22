import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    MESSAGES, addDays, addMonths, compareDay, formatDate, messages, monthGrid, monthNames, sameDay, startOfDay, weekStart, weekdayNames,
} from '../src';

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('calendar math', () => {
    it('adds months by clamping to the month end', () => {
        expect(addMonths(new Date(2026, 0, 31), 1).getDate()).toBe(28);
        expect(addMonths(new Date(2024, 0, 31), 1).getDate()).toBe(29);
        expect(addMonths(new Date(2026, 2, 31, 14, 30), -1)).toEqual(new Date(2026, 1, 28, 14, 30));
    });
    it('compares, truncates and adds days without touching the input', () => {
        const d = new Date(2026, 11, 31, 23, 59);
        expect(addDays(d, 1)).toEqual(new Date(2027, 0, 1, 23, 59));
        expect(startOfDay(d)).toEqual(new Date(2026, 11, 31));
        expect(sameDay(d, new Date(2026, 11, 31))).toBe(true);
        expect(compareDay(d, new Date(2026, 11, 31))).toBe(0);
        expect(compareDay(d, new Date(2027, 0, 1))).toBe(-1);
        expect(d).toEqual(new Date(2026, 11, 31, 23, 59));
    });
    it('builds a grid across a DST change', () => {
        vi.stubEnv('TZ', 'Europe/Berlin');
        const g = monthGrid(2026, 2, 1); // March 2026, Monday first
        expect(g).toHaveLength(42);
        expect(g.every((d, i) => i === 0 || compareDay(d, g[i - 1]!) === 1)).toBe(true);
        expect(g.every((d) => d.getHours() === 0)).toBe(true);
        expect(g[0]!.getDay()).toBe(1);
        const oct = monthGrid(2026, 9, 1); // October 2026, clocks go back
        expect(oct).toHaveLength(42);
        expect(oct.every((d, i) => i === 0 || compareDay(d, oct[i - 1]!) === 1)).toBe(true);
        expect(oct[0]!.getDay()).toBe(1);
    });
});

describe('locale data', () => {
    it('picks the first day of the week per locale', () => {
        expect(weekStart('en-US')).toBe(0);
        expect(weekStart('tr')).toBe(1);
    });
    it('falls back without week info', () => {
        vi.stubGlobal('Intl', { ...Intl, DateTimeFormat: Intl.DateTimeFormat, Locale: class {} });
        expect(['en', 'en-US', 'en-GB', 'en-AU', 'tr-TR', 'de', 'fr', 'es'].map(weekStart)).toEqual([0, 0, 1, 1, 1, 1, 1, 1]);
    });
    it('names months and weekdays through Intl', () => {
        expect(monthNames('de', 'long')[2]).toBe('März');
        expect(monthNames('de', 'short')[2]).toBe(formatDate(new Date(2026, 2, 1), 'MMM', 'de'));
        expect(weekdayNames('en', 1, 'short')[0]).toBe('Mon');
        expect(weekdayNames('en', 1, 'short')[6]).toBe('Sun');
        expect(weekdayNames('en', 0, 'narrow')[0]).toBe('S');
    });
});

describe('messages', () => {
    it('has every message in every locale', () => {
        const keys = Object.keys(MESSAGES.en).sort();
        for (const l of ['tr', 'de', 'fr', 'es'] as const) expect(Object.keys(MESSAGES[l]).sort()).toEqual(keys);
        for (const m of Object.values(MESSAGES)) {
            expect(m.min).toContain('{date}');
            expect(m.max).toContain('{date}');
        }
        expect(messages('tr-TR').today).toBe(MESSAGES.tr.today);
        expect(messages('it')).toBe(MESSAGES.en);
    });
});
