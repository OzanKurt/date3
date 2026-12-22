// Moment-shaped values for the compat layers. The script-tag builds take these from date3.global.js, so each
// compat file stays small.
import { ISO, formatDate, parseDate } from '../core/format';
import type { Date3Mode } from '../types';

export interface MomentLike {
    format(f?: string): string;
    toDate(): Date;
    isValid(): boolean;
    valueOf(): number;
    clone(): MomentLike;
}

interface MomentStatic {
    (d: Date): MomentLike;
    localeData?(): { longDateFormat(token: string): string };
}

const win = () => (typeof window === 'undefined' ? {} : window) as unknown as { moment?: MomentStatic };

export function toDate(v: unknown): Date | null {
    if (v && typeof (v as MomentLike).toDate === 'function') v = (v as MomentLike).toDate();
    let d: Date | null = null;
    if (v instanceof Date) d = new Date(v);
    else if (typeof v === 'number') d = new Date(v);
    else if (typeof v === 'string') {
        // `new Date('2026-01-02')` would read a date-only string as UTC.
        if (/T.*(Z|[+-]\d{2}:?\d{2})$/.test(v)) d = new Date(v);
        else {
            const text = v.trim().replace(' ', 'T').replace(/\.\d+$/, '');
            for (const f of [ISO.date, ISO.datetime, `${ISO.datetime}:ss`]) d ??= parseDate(text, f);
        }
    }
    return d && !Number.isNaN(d.getTime()) ? d : null;
}

// Moment's English definitions, for pages that do not load moment.
const LONG: Record<string, string> = {
    LT: 'h:mm A',
    LTS: 'h:mm:ss A',
    L: 'MM/DD/YYYY',
    LL: 'MMMM D, YYYY',
    LLL: 'MMMM D, YYYY h:mm A',
    LLLL: 'dddd, MMMM D, YYYY h:mm A',
    l: 'M/D/YYYY',
    ll: 'MMM D, YYYY',
    lll: 'MMM D, YYYY h:mm A',
    llll: 'ddd, MMM D, YYYY h:mm A',
};

export function momentFormat(fmt: string): string {
    return fmt.replace(/\[[^\]]*\]|LTS|LT|L{1,4}|l{1,4}|Do|d{1,4}/g, (t) => {
        if (t === 'Do') return 'D';
        if (t === 'dd') return 'ddd';
        const long = LONG[t];
        if (!long) return t;
        // A loaded moment knows what these mean in the page's locale.
        const local = win().moment?.localeData?.().longDateFormat(t);
        return local ? momentFormat(local) : long;
    });
}

export function dateObject(d: Date | null, format: string, locale: string): MomentLike | null {
    if (!d) return null;
    const moment = win().moment;
    if (moment) return moment(d);
    const copy = new Date(d);
    return {
        format: (f) => formatDate(copy, momentFormat(f ?? format), locale),
        toDate: () => new Date(copy),
        isValid: () => !Number.isNaN(copy.getTime()),
        valueOf: () => copy.getTime(),
        clone: () => dateObject(copy, format, locale)!,
    };
}

/** The date3 mode for an old picker's range, time and date switches. */
export const compatMode = (range: unknown, time: unknown, date: unknown = true): Date3Mode =>
    range ? (time ? 'datetime-range' : 'range') : !date ? 'time' : time ? 'datetime' : 'date';

/** Removes the Today, Now and Clear buttons, which the old pickers do not have, and the footer when that empties it. */
export function plainFooter(root: Element | null): void {
    root?.querySelectorAll('.date3__today,.date3__now,.date3__clear').forEach((b) => b.remove());
    root?.querySelector('.date3__footer:empty')?.remove();
}
