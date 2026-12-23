/**
 * clockpicker compat: `$('#c').clockpicker({ autoclose: true })` and `clockpicker(el, ...)`.
 *
 * A dial (or the `ui` date3 adds) that posts `HH:mm`, or `hh:mmA` with `twelvehour`; the field gets a native `change` from the core.
 */
import type { Date3Options } from '../types';
import { parseDate } from '../core/format';
import { bindings, now, registerPlugin, type JQueryCollection } from './shared';

export { install } from './shared';

export interface ClockpickerOptions {
    donetext?: string;
    autoclose?: boolean;
    twelvehour?: boolean;
    /** `'now'` or `'HH:mm'`: where the dial of an empty field starts. */
    default?: string;
    placement?: 'top' | 'bottom' | 'left' | 'right';
    align?: 'top' | 'bottom' | 'left' | 'right';
    /** date3 only: the time UI. Only the dial completes a pick by itself, so the others ignore autoclose and keep Done. */
    ui?: 'dial' | 'digital' | 'clock' | 'lcd';
}

const fields = bindings();

/** Data attributes arrive as strings. */
const on = (v: unknown) => String(v) === 'true';

function create(target: Element, call: ClockpickerOptions) {
    let start: string | undefined;
    let autoclose = false;
    const seed = () => (start === 'now' ? now(binding.inst) : start ? parseDate(start, 'HH:mm') : null);
    const binding = fields.bind(target, (_, anchor) => {
        // The old plugin reads the target's data attributes; the call beats them.
        const o: ClockpickerOptions = { ...plugin.defaults, ...anchor.dataset, ...call };
        start = o.default;
        const ui = o.ui || 'dial';
        autoclose = ui === 'dial' && on(o.autoclose);
        const options: Partial<Date3Options> = {
            mode: 'time',
            timeUi: ui,
            format: on(o.twelvehour) ? 'hh:mmA' : 'HH:mm',
            // The old plugin writes once: on Done, or with autoclose when the minute is picked.
            autoApply: false,
            autoclose,
            seed,
            messages: { apply: o.donetext || 'Done' },
            // Done writes what the dial shows, also when nothing was turned.
            onApply() {
                const { inst } = binding;
                if (!inst.input.value) inst.setDate(seed() ?? inst.blank());
            },
            // `left` and `right` of the field have no counterpart; the popup then picks its own side.
            drops: o.placement === 'top' ? 'up' : o.placement === 'bottom' ? 'down' : undefined,
            opens: o.align === 'right' ? 'left' : undefined,
        };
        return options;
    });
    // With autoclose the old plugin has no buttons: the minute applies.
    const { inst } = binding;
    if (autoclose) inst.on('open', () => document.getElementById(inst.display?.getAttribute('aria-controls') ?? '')?.querySelector('.date3__footer')?.remove());
    return binding;
}

function run(els: Element[], arg?: ClockpickerOptions | string): void {
    for (const el of els) {
        const found = fields.find(el);
        // A second call keeps the picker; show, hide and remove do nothing on a fresh element, an unknown name throws.
        if (typeof arg !== 'string') {
            if (!found) create(el, arg ?? {});
        } else if (arg === 'show') found?.inst.open();
        else if (arg === 'hide') found?.inst.close();
        else if (arg === 'remove') found?.destroy();
        else throw new Error(`date3: unknown clockpicker method "${arg}".`);
    }
}

/** The plugin without jQuery: same arguments, after the target. */
export function clockpicker(target: string | Element | ArrayLike<Element>, arg?: ClockpickerOptions | 'show' | 'hide' | 'remove'): void {
    const els = typeof target === 'string' ? document.querySelectorAll(target) : target instanceof Element ? [target] : target;
    run(Array.from(els), arg);
}

const plugin = Object.assign(
    function (this: JQueryCollection, ...[arg]: unknown[]) {
        run(Array.from(this), arg as ClockpickerOptions | string | undefined);
        return this;
    },
    { defaults: {} as ClockpickerOptions },
);
registerPlugin('clockpicker', plugin);
