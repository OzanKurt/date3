/**
 * bootstrap-datepicker compat: `$('#d').datepicker({ format: 'dd-mm-yyyy' })` and `datepicker(el, ...)`.
 *
 * The value stays in the old `format`; `changeDate`, `clearDate`, `show` and `hide` fire on the field.
 */
import { Date3 } from '../core/Date3';
import { formatDate } from '../core/format';
import type { Date3Options } from '../types';
import { registerPlugin, resolveTarget, trigger, type JQueryCollection } from './shared';

export { install } from './shared';

export interface DatepickerOptions {
    format?: string;
    autoclose?: boolean;
    startDate?: Date | string;
    endDate?: Date | string;
    todayHighlight?: boolean;
    todayBtn?: boolean | 'linked';
    clearBtn?: boolean;
    language?: string;
    weekStart?: number;
    daysOfWeekDisabled?: number[] | string | number;
    datesDisabled?: (Date | string)[] | Date | string;
    orientation?: string;
    container?: string | HTMLElement | ArrayLike<HTMLElement>;
}

const TOKENS: Record<string, string> = { d: 'D', dd: 'DD', D: 'ddd', DD: 'dddd', m: 'M', mm: 'MM', M: 'MMM', MM: 'MMMM', yy: 'YY', yyyy: 'YYYY' };

export function bootstrapFormat(fmt: string): string {
    // Other letters are literal text here but could be date3 tokens, so they are bracketed.
    return fmt.replace(/(yyyy|yy|dd?|DD?|mm?|MM?)|[a-ce-ln-xzA-CE-LN-Z]+/g, (m, token?: string) => (token ? TOKENS[token]! : `[${m}]`));
}

interface State {
    inst: Date3;
    format: string;
    /** Display text date3 last wrote, to tell which of the two inputs a script changed before `update`. */
    shown: string;
    updating: boolean;
    destroy(): void;
}

const states = new WeakMap<Element, State>();

/** A date or a string in the field's format; anything else (bootstrap's -Infinity, false, '') means no limit. */
const limit = (v: unknown) => (v instanceof Date || (typeof v === 'string' && v) ? v : undefined);

function create(target: Element, o: DatepickerOptions): State {
    const { input, anchor, proxy } = resolveTarget(target);
    const format = o.format ?? input.dataset.dateFormat ?? anchor.dataset.dateFormat ?? 'mm/dd/yyyy';
    const options: Partial<Date3Options> = {
        format: bootstrapFormat(format),
        // bootstrap-datepicker is English unless told otherwise; the page's locale would change posted month names.
        locale: o.language ?? 'en',
        min: limit(o.startDate),
        max: limit(o.endDate),
        autoApply: o.autoclose !== false,
    };
    if (o.weekStart !== undefined) options.weekStart = Number(o.weekStart);
    if (o.daysOfWeekDisabled !== undefined) options.disabledDaysOfWeek = String(o.daysOfWeekDisabled).match(/\d/g)?.map(Number);
    if (o.datesDisabled) options.disabledDates = ([] as (Date | string)[]).concat(o.datesDisabled);
    const c = o.container;
    const container = typeof c === 'string' ? document.querySelector<HTMLElement>(c) : c instanceof HTMLElement ? c : c?.[0];
    if (container) options.appendTo = container;

    const inst = new Date3(input, options);
    const display = inst.display;
    if (proxy && display) display.tabIndex = -1;

    // date3 moved the id to the display: fire there, where later and delegated handlers look, and on the element
    // that handlers were bound to before.
    const field = display ?? input;
    const host = anchor === input ? field : anchor.contains(field) ? field : anchor;
    const fire = (type: string, extra: Record<string, unknown> = {}) => {
        trigger(host, type, extra);
        if (host !== input) trigger(input, type, extra, false);
    };

    inst.on('change', ({ date }) => {
        state.shown = display?.value ?? '';
        const extra = {
            date,
            format: (...args: unknown[]) => {
                const f = args.find((a): a is string => typeof a === 'string');
                return date ? formatDate(date, f ? bootstrapFormat(f) : inst.options.format!, inst.options.locale) : '';
            },
        };
        if (!date) fire('clearDate', extra);
        fire('changeDate', extra);
    });
    inst.on('open', () => {
        const popup = document.getElementById(display?.getAttribute('aria-controls') ?? '');
        if (popup) {
            popup.classList.toggle('no-today-highlight', o.todayHighlight === false);
            if (!o.todayBtn) popup.querySelector('.date3__today')?.remove();
            if (!o.clearBtn) popup.querySelector('.date3__clear')?.remove();
            const footer = popup.querySelector('.date3__footer');
            if (footer && !footer.children.length) footer.remove();
        }
        fire('show', { date: inst.getDate() });
    });
    inst.on('close', ({ date }) => fire('hide', { date }));

    // Add-on buttons of a wrapper, and a button target, open the picker.
    const click = (e: Event) => {
        const inPopup = e.composedPath().some((n) => (n as Element).classList?.contains('date3__popup'));
        const t = e.target as Element;
        if (!inPopup && !t.closest('input') && Date3.get(input) === inst) inst.open();
    };
    if (anchor !== input) anchor.addEventListener('click', click);

    const state: State = {
        inst,
        format,
        shown: display?.value ?? '',
        updating: false,
        destroy() {
            anchor.removeEventListener('click', click);
            inst.destroy();
            for (const el of [target, input, display]) if (el) states.delete(el);
            if (proxy) input.remove();
        },
    };
    for (const el of [target, input, display]) if (el) states.set(el, state);
    return state;
}

/** Reads a value a script wrote with `.val()`: into the display (the element with the id) or into the original. */
function update(state: State): void {
    const { inst } = state;
    const { input, display } = inst;
    // A change handler may call update again.
    if (state.updating) return;
    state.updating = true;
    try {
        if (display && display.value !== state.shown) input.value = display.value;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        const date = inst.getDate();
        if (date) inst.setDate(date, { silent: true });
        state.shown = display?.value ?? '';
    } finally {
        state.updating = false;
    }
}

function call(state: State, method: string, arg: unknown): void {
    const { inst } = state;
    switch (method) {
        case 'setDate':
            return inst.setDate((arg as Date | string | undefined) ?? null);
        case 'update':
            return arg === undefined ? update(state) : inst.setDate(arg as Date | string);
        case 'setStartDate':
            return inst.setOptions({ min: limit(arg) });
        case 'setEndDate':
            return inst.setOptions({ max: limit(arg) });
        case 'show':
            return inst.open();
        case 'hide':
            return inst.close();
        case 'destroy':
            return state.destroy();
        default:
            throw new Error(`date3: unknown datepicker method "${method}".`);
    }
}

function run(els: Element[], arg?: DatepickerOptions | string, value?: unknown): unknown {
    const found = els.map((el) => {
        const state = states.get(el);
        // Destroyed or re-initialised behind our back.
        if (state && Date3.get(state.inst.input) === state.inst) return state;
        state?.destroy();
        // As the old plugin did, a method call on a fresh element initialises it first.
        return arg === 'destroy' || arg === 'hide' ? undefined : create(el, typeof arg === 'object' ? arg : {});
    });
    if (typeof arg !== 'string') return;
    if (arg === 'getDate') return found[0]?.inst.getDate() ?? null;
    // A selector can match both the original and its display, which share one state.
    for (const state of new Set(found)) if (state) call(state, arg, value);
}

/** The plugin without jQuery: same arguments, after the target. Returns the date for `'getDate'`. */
export function datepicker(target: string | Element | ArrayLike<Element>, arg?: DatepickerOptions | string, value?: unknown): unknown {
    const els = typeof target === 'string' ? document.querySelectorAll(target) : target instanceof Element ? [target] : target;
    return run(Array.from(els), arg, value);
}

registerPlugin('datepicker', function (this: JQueryCollection, ...[arg, value]: unknown[]) {
    const result = run(Array.from(this), arg as DatepickerOptions | string | undefined, value);
    return arg === 'getDate' ? result : this;
});
