/**
 * bootstrap-daterangepicker compat: `$('#r').daterangepicker(options, callback)` and `daterangepicker(el, ...)`.
 *
 * `data('daterangepicker')` carries `startDate`, `endDate` and the old setters; `apply`, `cancel`, `show` and `hide`
 * fire with the `.daterangepicker` namespace and the picker as second argument.
 */
import { Date3 } from '../core/Date3';
import type { Date3Options } from '../types';
import { dateObject, momentFormat, openOnClick, registerPlugin, resolveTarget, toDate, trigger, type JQueryCollection, type MomentLike } from './shared';

export { install, type MomentLike } from './shared';

type DateInput = Date | string | number | MomentLike;

export interface DaterangepickerOptions {
    startDate?: DateInput;
    endDate?: DateInput;
    minDate?: DateInput | false;
    maxDate?: DateInput | false;
    singleDatePicker?: boolean;
    timePicker?: boolean;
    timePicker24Hour?: boolean;
    timePickerIncrement?: number;
    autoApply?: boolean;
    autoUpdateInput?: boolean;
    ranges?: Record<string, [DateInput, DateInput]>;
    opens?: 'left' | 'right' | 'center';
    drops?: 'up' | 'down' | 'auto';
    parentEl?: string | HTMLElement | ArrayLike<HTMLElement>;
    locale?: { format?: string; separator?: string; applyLabel?: string; cancelLabel?: string };
}

export type DaterangepickerCallback = (start: MomentLike, end: MomentLike, label?: string) => void;

export interface Daterangepicker {
    readonly startDate: MomentLike;
    readonly endDate: MomentLike;
    /** The target as given: a jQuery object from `$.fn`, else the element. */
    readonly element: any;
    /** The popup, or an empty stand-in while it is closed. */
    readonly container: any;
    setStartDate(d: DateInput): void;
    setEndDate(d: DateInput): void;
    remove(): void;
}

const pickers = new WeakMap<Element, { picker: Daterangepicker; input: HTMLInputElement }>();

/** Strings are left to the core, which reads them in the field's format. */
const value = (v: unknown): Date | string | undefined => (typeof v === 'string' ? v || undefined : (toDate(v) ?? undefined));

function create(target: Element, call: DaterangepickerOptions, callback?: DaterangepickerCallback, $el?: any): Daterangepicker {
    pickers.get(target)?.picker.remove();
    const { input, anchor, proxy } = resolveTarget(target);
    const defaults = plugin.defaults;
    const o = { ...defaults, ...call };
    const l = { ...defaults.locale, ...call.locale };
    const single = !!o.singleDatePicker;
    const auto = o.autoUpdateInput !== false;
    // shortcut: timePicker maps to date modes until Task 9 adds time views
    const format = momentFormat(l.format ?? (o.timePicker ? (o.timePicker24Hour ? 'L HH:mm' : 'L LT') : 'L'));
    const messages: Date3Options['messages'] = {};
    if (l.applyLabel) messages.apply = l.applyLabel;
    if (l.cancelLabel) messages.cancel = l.cancelLabel;

    let start = new Date();
    let end = new Date();
    const host = anchor.contains(input) ? input : anchor;
    const fire = (name: string) => trigger(host, `${name}.daterangepicker`, { picker }, [picker]);
    const object = (d: Date, ...time: [number, number, number, number]) => {
        const copy = new Date(d);
        // Pages send `endDate` to the server as the end of that day.
        if (!o.timePicker) copy.setHours(...time);
        return dateObject(copy, format, inst.options.locale!)!;
    };

    const options: Partial<Date3Options> = {
        mode: single ? 'date' : 'range',
        format,
        // The old plugin is English unless told otherwise.
        locale: 'en',
        separator: l.separator ?? ' - ',
        // A single date has no Apply button in the old plugin either.
        autoApply: single || !!o.autoApply,
        manual: !auto,
        min: value(o.minDate),
        max: value(o.maxDate),
        minuteStep: o.timePickerIncrement ?? 1,
        opens: o.opens,
        drops: o.drops,
        messages,
        onApply(label) {
            callback?.(picker.startDate, picker.endDate, label);
            fire('apply');
        },
    };
    if (o.ranges) {
        options.ranges = Object.fromEntries(
            Object.entries(o.ranges).map(([label, [a, b]]) => [label, [value(a) ?? '', value(b) ?? ''] as [Date | string, Date | string]]),
        );
    }
    const p = o.parentEl;
    const parent = typeof p === 'string' ? (p === 'body' ? null : document.querySelector<HTMLElement>(p)) : p instanceof HTMLElement ? p : p?.[0];
    if (parent) options.appendTo = parent;

    const inst = new Date3(input, options);
    const display = inst.display;
    if (proxy && display) display.tabIndex = -1;
    // The original is hidden now; page code that focuses it means the visible field.
    if (display) input.focus = (f) => display.focus(f);

    /** Keeps the last dates, which the old picker did not lose when the page cleared the input. */
    const remember = () => {
        const [a, b] = single ? [inst.getDate(), inst.getDate()] : inst.getRange();
        if (a) start = a;
        if (b) end = b;
    };
    const write = () => {
        if (single) inst.setDate(start, { silent: true });
        else inst.setRange(start, end, { silent: true });
    };

    // Options beat the input's own value, which the core has already read.
    const [from, to] = [value(o.startDate), value(o.endDate)];
    remember();
    const unread = !!input.value && !inst.getDate();
    if (from !== undefined || to !== undefined) {
        // The setter is the core's parser; write() below puts the input right (in manual mode it never changed).
        const parse = (v: Date | string) => (inst.setDate(v, { silent: true }), inst.getDate());
        if (from !== undefined) start = parse(from) ?? start;
        if (to !== undefined) end = parse(to) ?? end;
    }
    if (single || end < start) end = new Date(start);
    // Text the core could not read is the page's data: leave it unless the options replace it.
    if (!unread || from !== undefined || to !== undefined) write();

    inst.on('change', remember);
    inst.on('close', () => {
        remember();
        fire('hide');
    });
    const popup = () => document.getElementById(display?.getAttribute('aria-controls') ?? '');
    inst.on('open', () => {
        const root = popup();
        // The old plugin has no Today or Clear button.
        root?.querySelectorAll('.date3__today, .date3__clear').forEach((b) => b.remove());
        const footer = root?.querySelector('.date3__footer');
        if (footer && !footer.children.length) footer.remove();
        // On the button itself, so it runs before the popup's own handler closes.
        root?.querySelector('.date3__cancel')?.addEventListener('click', () => fire('cancel'));
        fire('show');
    });
    const unclick = openOnClick(anchor, inst);

    const element = $el ?? target;
    const $ = $el?.constructor;
    const picker: Daterangepicker = {
        get startDate() {
            return object(start, 0, 0, 0, 0);
        },
        get endDate() {
            return object(end, 23, 59, 59, 999);
        },
        element,
        get container() {
            const root = popup() ?? document.createElement('div');
            return $ ? $(root) : root;
        },
        setStartDate(d) {
            const v = value(d);
            if (v === undefined) return;
            inst.setDate(v, { silent: true });
            start = inst.getDate() ?? start;
            if (single || end < start) end = new Date(start);
            write();
        },
        setEndDate(d) {
            const v = value(d);
            if (v === undefined) return;
            inst.setDate(v, { silent: true });
            end = inst.getDate() ?? end;
            if (end < start) end = new Date(start);
            if (single) start = new Date(end);
            write();
        },
        remove() {
            unclick();
            delete (input as { focus?: unknown }).focus;
            inst.destroy();
            pickers.delete(target);
            if (proxy) input.remove();
            $el?.off('.daterangepicker').removeData('daterangepicker');
        },
    };
    pickers.set(target, { picker, input });
    $el?.data('daterangepicker', picker);
    return picker;
}

/** The plugin without jQuery: returns the picker of the (first) target. */
export function daterangepicker(target: string | Element, options: DaterangepickerOptions = {}, callback?: DaterangepickerCallback): Daterangepicker {
    const el = typeof target === 'string' ? document.querySelector(target)! : target;
    return create(el, options, callback);
}

// Pages set `$.fn.daterangepicker.defaults` or assign into it.
const plugin = Object.assign(
    function (this: JQueryCollection, ...[options, callback]: unknown[]) {
        const all = Array.from(this);
        // A class selector also matches the display of an initialised field, which is the same picker.
        const displays = new Set(all.map((el) => Date3.get(el)?.display));
        all.forEach((el, i) => {
            if (displays.has(el as HTMLInputElement) && all.length > 1) return;
            create(el, (options ?? {}) as DaterangepickerOptions, callback as DaterangepickerCallback, (this as any).eq(i));
        });
        return this;
    },
    { defaults: {} as DaterangepickerOptions },
);
registerPlugin('daterangepicker', plugin);
