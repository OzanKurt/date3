import { names } from './format';

// Calendar fields only, never milliseconds: a DST day is not 24 hours long.
export function addDays(d: Date, n: number): Date {
    const r = new Date(d);
    r.setDate(r.getDate() + n);
    return r;
}

export function addMonths(d: Date, n: number): Date {
    const r = new Date(d);
    r.setDate(1);
    r.setMonth(r.getMonth() + n);
    const last = new Date(r);
    last.setMonth(last.getMonth() + 1, 0);
    r.setDate(Math.min(d.getDate(), last.getDate()));
    return r;
}

export function startOfDay(d: Date): Date {
    const r = new Date(d);
    r.setHours(0, 0, 0, 0);
    return r;
}

/** -1, 0 or 1 by calendar day; the time of day is ignored. */
export function compareDay(a: Date, b: Date): number {
    return Math.sign(a.getFullYear() - b.getFullYear() || a.getMonth() - b.getMonth() || a.getDate() - b.getDate());
}

export const sameDay = (a: Date, b: Date): boolean => compareDay(a, b) === 0;

/** Six full weeks covering the month, so the grid never changes height. */
export function monthGrid(year: number, month: number, weekStart: number): Date[] {
    const first = new Date(2000, 0, 1);
    // setFullYear keeps years below 100 as written.
    first.setFullYear(year, month, 1);
    const lead = (first.getDay() - weekStart + 7) % 7;
    return Array.from({ length: 42 }, (_, i) => startOfDay(addDays(first, i - lead)));
}

// For engines without week info. Anything not listed starts on Monday.
const WEEK_START: Record<string, number> = { en: 0, 'en-US': 0, 'en-GB': 1 };

type WeekInfo = { firstDay: number };

export function weekStart(locale: string): number {
    try {
        const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo };
        const info = l.getWeekInfo?.() ?? l.weekInfo;
        // Intl counts Monday 1 to Sunday 7.
        if (info) return info.firstDay % 7;
    } catch {
        // Unsupported or malformed locale: use the table.
    }
    return WEEK_START[locale] ?? WEEK_START[locale.split('-')[0]!] ?? 1;
}

export function monthNames(locale: string, style: 'long' | 'short'): string[] {
    return names(style === 'long' ? 'MMMM' : 'MMM', locale).slice();
}

export function weekdayNames(locale: string, weekStart: number, style: 'short' | 'narrow'): string[] {
    const list = names('ddd', locale, style);
    return list.map((_, i) => list[(i + weekStart) % 7]!);
}
