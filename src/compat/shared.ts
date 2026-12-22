// Helpers shared by the compat layers: jQuery plugin registration, old value shapes and old events.
import { Date3 } from '../core/Date3';
import { ISO, formatDate, parseDate } from '../core/format';

export interface JQueryCollection extends ArrayLike<Element> {
    trigger(event: unknown): unknown;
    triggerHandler(event: unknown): unknown;
}

export interface JQueryLike {
    (el: Element): JQueryCollection;
    fn: object;
    Event(type: string, props?: object): unknown;
}

export interface MomentLike {
    format(f?: string): string;
    toDate(): Date;
    isValid(): boolean;
    valueOf(): number;
    clone(): MomentLike;
}

type Handler = (this: JQueryCollection, ...args: unknown[]) => unknown;

interface MomentStatic {
    (d: Date): MomentLike;
    localeData?(): { longDateFormat(token: string): string };
}

const win = () => (typeof window === 'undefined' ? {} : window) as unknown as { jQuery?: JQueryLike; moment?: MomentStatic };

const plugins = new Map<string, Handler>();
let installed: JQueryLike | undefined;

const add = ($: JQueryLike, name: string, handler: Handler) => (($.fn as Record<string, unknown>)[name] = handler);

/** Adds the registered plugins to a jQuery that is not `window.jQuery`. */
export function install($: JQueryLike): void {
    installed = $;
    plugins.forEach((handler, name) => add($, name, handler));
}

export function registerPlugin(name: string, handler: Handler): void {
    plugins.set(name, handler);
    for (const $ of [win().jQuery, installed]) if ($) add($, name, handler);
}

/**
 * The input that holds the value of a plugin call and the element it is anchored to. A wrapper uses its first input;
 * a target without one (a button) gets an unnamed, invisible proxy input after it, so nothing extra is posted.
 */
export function resolveTarget(target: Element): { input: HTMLInputElement; anchor: HTMLElement; proxy: boolean } {
    const anchor = target as HTMLElement;
    const found = target instanceof HTMLInputElement ? target : target.querySelector('input');
    if (found) return { input: found, anchor, proxy: false };
    const input = document.createElement('input');
    input.className = 'date3__proxy';
    input.tabIndex = -1;
    anchor.after(input);
    // The core does not copy tabindex to the display it creates.
    return { input, anchor, proxy: true };
}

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

/** Fires an old plugin's event. `bubbles: false` reaches only the handlers bound on the element itself. */
export function trigger(el: HTMLElement, type: string, extra: Record<string, unknown>, bubbles = true): void {
    const $ = installed ?? win().jQuery;
    if ($) {
        // jQuery reads `name.namespace` from a string only; an Event object needs the two apart.
        const [name, ...namespace] = type.split('.');
        const event = $.Event(name!, namespace.length ? { ...extra, namespace: namespace.join('.') } : extra);
        $(el)[bubbles ? 'trigger' : 'triggerHandler'](event);
        return;
    }
    el.dispatchEvent(Object.assign(new CustomEvent(type, { bubbles, detail: extra }), extra));
}
