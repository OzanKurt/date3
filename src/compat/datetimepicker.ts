/**
 * Eonasdan bootstrap-datetimepicker v3 and v4 compat: `$('#t').datetimepicker({ format })` and `datetimepicker(el, ...)`.
 *
 * `data('DateTimePicker')` has v4's `date()` and v3's `getDate`/`setDate`; `dp.change`, `dp.show` and `dp.hide` fire on
 * the field. `icons` and `sideBySide` are accepted and ignored.
 */
import type { Date3Options } from '../types';
import { bindings, compatMode, dateObject, momentFormat, now, prefill, registerPlugin, toDate, trigger, type Binding, type JQueryCollection, type MomentLike } from './shared';
import { parseDate } from '../core/format';

export { install, type MomentLike } from './shared';

type DateInput = Date | string | number | MomentLike | null | false;

export interface DatetimepickerOptions {
    format?: string | false;
    pickDate?: boolean;
    pickTime?: boolean;
    minDate?: DateInput;
    maxDate?: DateInput;
    defaultDate?: DateInput;
    useCurrent?: boolean;
    icons?: object;
    locale?: string;
    language?: string;
    sideBySide?: boolean;
    stepping?: number;
    /** v3's name for `stepping`. */
    minuteStepping?: number;
    widgetParent?: string | HTMLElement | ArrayLike<HTMLElement> | null;
}

export interface DateTimePicker {
    date(): MomentLike | null;
    date(value: DateInput): DateTimePicker;
    getDate(): MomentLike | null;
    setDate(value: DateInput): DateTimePicker;
    minDate(): MomentLike | false;
    minDate(value: DateInput): DateTimePicker;
    maxDate(): MomentLike | false;
    maxDate(value: DateInput): DateTimePicker;
    show(): DateTimePicker;
    hide(): DateTimePicker;
    destroy(): void;
}

const METHODS = ['date', 'getDate', 'setDate', 'minDate', 'maxDate', 'show', 'hide', 'destroy'];

const fields = bindings();
const apis = new WeakMap<Binding, DateTimePicker>();

/** Strings are left to the core, which reads them in the field's format. */
const value = (v: unknown): Date | string | undefined => (typeof v === 'string' ? v || undefined : (toDate(v) ?? undefined));

function create(target: Element, call: DatetimepickerOptions, $el?: any): DateTimePicker {
    const o = { ...plugin.defaults, ...call };
    // The old plugin is English unless told otherwise; the page's locale would change posted month names.
    const locale = [o.locale, o.language].find((l) => typeof l === 'string') ?? 'en';
    let format = '';
    const binding = fields.bind(target, (input, anchor) => {
        const raw = call.format || input.dataset.dateFormat || anchor.dataset.dateFormat || o.format;
        let f = raw ? momentFormat(raw) : '';
        const tokens = f.replace(/\[[^\]]*\]/g, '');
        const time = o.pickTime !== false && (!f || /[Hhms]/.test(tokens));
        const date = o.pickDate !== false && (!f || /[YMDd]/.test(tokens));
        // The old defaults, so a call without a format posts what it used to.
        format = f ||= momentFormat(date ? (time ? 'L LT' : 'L') : 'LT');
        const p = o.widgetParent;
        const parent = typeof p === 'string' ? document.querySelector<HTMLElement>(p) : p instanceof HTMLElement ? p : p?.[0];
        const options: Partial<Date3Options> = {
            mode: compatMode(false, time, date),
            format: f,
            locale,
            min: value(o.minDate),
            max: value(o.maxDate),
            minuteStep: o.stepping ?? o.minuteStepping ?? 1,
        };
        if (parent) options.appendTo = parent;
        return options;
    });
    const { inst, host } = binding;

    const object = (d: Date | null) => dateObject(d, format, locale);
    const fire = (type: string, extra: Record<string, unknown> = {}) => trigger(host, type, { date: object(inst.getDate()), ...extra });

    const initial = value(o.defaultDate);
    if (initial !== undefined && !inst.input.value) inst.setDate(initial, { silent: true });

    let last = inst.getDate();
    inst.on('change', ({ date }) => {
        const oldDate = object(last);
        last = date;
        // The old plugin reports a cleared field as `false`.
        fire('dp.change', { date: object(date) ?? false, oldDate });
    });
    inst.on('open', () => {
        // v3, told apart by its option name, rounds to the nearest step.
        if (o.useCurrent !== false) prefill(inst, now(inst, !!o.minuteStepping && !o.stepping));
        fire('dp.show');
    });
    inst.on('close', () => fire('dp.hide'));

    const limit = (key: 'min' | 'max', v?: DateInput) => {
        if (v !== undefined) {
            inst.setOptions({ [key]: value(v) });
            return api;
        }
        const set = inst.options[key];
        return object(toDate(set) ?? (typeof set === 'string' ? parseDate(set, format, locale) : null)) ?? false;
    };
    const setDate = (v: DateInput) => {
        inst.setDate(value(v) ?? null);
        return api;
    };
    const api = {
        date: (v?: DateInput) => (v === undefined ? object(inst.getDate()) : setDate(v)),
        getDate: () => object(inst.getDate()),
        setDate,
        minDate: (v?: DateInput) => limit('min', v),
        maxDate: (v?: DateInput) => limit('max', v),
        show() {
            inst.open();
            return api;
        },
        hide() {
            inst.close();
            return api;
        },
        destroy() {
            binding.destroy();
            $el?.removeData('DateTimePicker');
        },
    } as DateTimePicker;
    apis.set(binding, api);
    return api;
}

function init(el: Element, options: DatetimepickerOptions, $el?: any): DateTimePicker {
    // As in the old plugin, a second call keeps the picker.
    const found = fields.find(el);
    const api = found ? apis.get(found)! : create(el, options, $el);
    $el?.data('DateTimePicker', api);
    return api;
}

/** The plugin without jQuery: returns the `DateTimePicker` API of the (first) target. */
export function datetimepicker(target: string | Element, options: DatetimepickerOptions = {}): DateTimePicker {
    return init(typeof target === 'string' ? document.querySelector(target)! : target, options);
}

const plugin = Object.assign(
    function (this: JQueryCollection, ...[arg, ...args]: unknown[]) {
        const method = typeof arg === 'string' ? arg : '';
        if (typeof arg === 'string' && !METHODS.includes(arg)) throw new Error(`date3: unknown datetimepicker method "${arg}".`);
        const results = Array.from(this).map((el, i) => {
            const api = init(el, method ? {} : ((arg ?? {}) as DatetimepickerOptions), (this as any).eq(i));
            const result = method ? (api as any)[method](...args) : api;
            return result === api ? undefined : result;
        });
        // A getter answers for the first element; everything else chains.
        return results[0] === undefined ? this : results[0];
    },
    { defaults: {} as DatetimepickerOptions },
);
registerPlugin('datetimepicker', plugin);
