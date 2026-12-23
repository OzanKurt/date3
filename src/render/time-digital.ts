import type { Date3 } from '../core/Date3';
import { hasSeconds, is12h } from '../core/format';
import { button, el, registerView, views } from './views';
import './days';

/** A time picker for one end of the value; it owns its events, so the popup's own click and key paths never see them. */
export interface TimeView {
    root: HTMLElement;
    /** Rebuilds the content inside root, which stays the same element. */
    render(): void;
}

export type TimeUi = (inst: Date3, end: 0 | 1) => TimeView;

/** Time UIs by timeUi; the dial and the clocks register themselves here. */
export const timeUis: Partial<Record<Date3['options']['timeUi'], TimeUi>> = {};

export const pad = (n: number) => String(n).padStart(2, '0');

/** Time shown for one end: the draft or committed value, else the start's, else where an empty value starts. */
export function shown(inst: Date3, end: 0 | 1): Date {
    const sel = inst.selection;
    const v = new Date(sel[end] ?? sel[0] ?? inst.options.seed?.() ?? inst.blank());
    // A time turns on 2000-01-01, which has no DST change (see Date3.pickTime).
    if (inst.options.mode === 'time') v.setFullYear(2000, 0, 1);
    return v;
}

export const hourOff = (inst: Date3, h: number) => !!inst.options.enabledHours && !inst.options.enabledHours.includes(h);

/** True when every hour of the morning (or afternoon) is disabled, so AM (or PM) leads nowhere. */
export const halfOff = (inst: Date3, pm: boolean) => Array.from({ length: 12 }, (_, i) => i + (pm ? 12 : 0)).every((h) => hourOff(inst, h));

/** The `.date3__time` root of one end, labelled for range rows. */
export function timeRoot(inst: Date3, end: 0 | 1): HTMLElement {
    const root = el('div', 'date3__time');
    root.setAttribute('role', 'group');
    if (inst.isRange) root.setAttribute('aria-label', end ? inst.messages.endTime : inst.messages.startTime);
    return root;
}

type Option = [value: string, text: string, selected: boolean, disabled: boolean];

export const digital: TimeUi = (inst, end) => {
    const root = timeRoot(inst, end);
    let first = true;

    function column(name: string, label: string, options: Option[]): HTMLElement {
        const col = el('div', `date3__col date3__col-${name}`);
        col.setAttribute('role', 'listbox');
        col.setAttribute('aria-label', label);
        // One tab stop per column: the selected option, else the first enabled one.
        let active = options.findIndex((o) => o[2] && !o[3]);
        if (active < 0) active = options.findIndex((o) => !o[3]);
        options.forEach(([value, text, selected, disabled], i) => {
            const b = button('date3__option', text);
            b.setAttribute('role', 'option');
            b.setAttribute('aria-selected', String(selected));
            b.classList.toggle('is-selected', selected);
            b.dataset.value = value;
            b.tabIndex = i === active ? 0 : -1;
            if (disabled) {
                b.disabled = true;
                b.setAttribute('aria-disabled', 'true');
                b.classList.add('is-disabled');
            }
            col.append(b);
        });
        return col;
    }

    function render(): void {
        const { messages: m, format } = inst;
        const v = shown(inst, end);
        const h = v.getHours();
        const pm = h >= 12;
        const twelve = is12h(format);
        const list = (n: number, step = 1) => Array.from({ length: Math.ceil(n / step) }, (_, i) => i * step);
        const hours = twelve ? list(12).map((i): Option => {
            const x = i || 12;
            return [String(x), pad(x), i === h % 12, hourOff(inst, i + (pm ? 12 : 0))];
        }) : list(24).map((i): Option => [String(i), pad(i), i === h, hourOff(inst, i)]);
        const cols = [
            column('hours', m.hours, hours),
            column('minutes', m.minutes, list(60, inst.options.minuteStep).map((i) => [String(i), pad(i), i === v.getMinutes(), false])),
        ];
        if (hasSeconds(format)) cols.push(column('seconds', m.seconds, list(60).map((i) => [String(i), pad(i), i === v.getSeconds(), false])));
        if (twelve) cols.push(column('ampm', `${m.am}/${m.pm}`, [['AM', m.am, !pm, halfOff(inst, false)], ['PM', m.pm, pm, halfOff(inst, true)]]));
        const before = [...root.querySelectorAll<HTMLElement>('.date3__col')].map((c) => c.scrollTop);
        const wrap = el('div', 'date3__digital');
        wrap.append(...cols);
        root.replaceChildren(wrap);
        // After layout: centre the selection on the first render, then keep where the user scrolled.
        const centre = first;
        first = false;
        (globalThis.requestAnimationFrame ?? setTimeout)(() => cols.forEach((c, i) => {
            const s = c.querySelector<HTMLElement>('[tabindex="0"]');
            c.scrollTop = centre || before[i] === undefined ? (s ? s.offsetTop - (c.clientHeight - s.offsetHeight) / 2 : 0) : before[i]!;
        }));
    }

    function choose(b: HTMLButtonElement, close: boolean): void {
        const name = b.parentElement!.className.match(/date3__col-(\w+)/)![1]!;
        const value = b.dataset.value!;
        const t = shown(inst, end);
        const h = t.getHours();
        if (name === 'hours') t.setHours(is12h(inst.format) ? (+value % 12) + (h >= 12 ? 12 : 0) : +value);
        else if (name === 'minutes') t.setMinutes(+value);
        else if (name === 'seconds') t.setSeconds(+value);
        else t.setHours((h % 12) + (value === 'PM' ? 12 : 0));
        // pickTime has re-rendered the popup, this view included.
        inst.pickTime(t, end, close);
        if (!root.isConnected) return;
        root.querySelector<HTMLElement>(`.date3__col-${name} [data-value="${value}"]`)?.focus();
    }

    inst.onOpen(root, 'click', (e) => {
        const b = (e.target as Element).closest<HTMLButtonElement>('.date3__option');
        if (!b) return;
        e.stopPropagation();
        if (!b.disabled) choose(b, false);
    });
    inst.onOpen(root, 'keydown', (e) => {
        const k = e as KeyboardEvent;
        const b = (k.target as Element).closest<HTMLButtonElement>('.date3__option');
        if (!b) return;
        // Enter picks and closes; Space picks and stays.
        if (k.key === 'Enter' || k.key === ' ') choose(b, k.key === 'Enter');
        else {
            const opts = [...b.parentElement!.querySelectorAll<HTMLButtonElement>('.date3__option:not(:disabled)')];
            const at = opts.indexOf(b);
            const to = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: opts.length - 1 }[k.key];
            if (to === undefined) return;
            const next = opts[Math.max(0, Math.min(opts.length - 1, to))];
            if (next) {
                b.tabIndex = -1;
                next.tabIndex = 0;
                next.focus();
            }
        }
        k.preventDefault();
        k.stopPropagation();
    });
    return { root, render };
};

const ui = (inst: Date3): TimeUi => timeUis[inst.options.timeUi] ?? digital;

registerView('time', ({ inst }) => {
    const t = ui(inst)(inst, 0);
    return { render: () => (t.render(), t.root) };
});

// Datetime modes wrap the days view: a time view beside it, a row per end under a range, tabs on narrow screens.
const days = views.get('days')!;
registerView('days', (ctx) => {
    const inner = days(ctx);
    const { inst } = ctx;
    if (inst.options.mode === 'date' || inst.options.mode === 'range') return inner;
    const range = inst.isRange;
    // shortcut: a dial range uses the digital columns, two dials would not fit; upgrade if a dial range is asked for
    const row = inst.options.timeUi === 'dial' ? digital : ui(inst);
    const times = range ? [row(inst, 0), row(inst, 1)] : [ui(inst)(inst, 0)];
    const narrow = !range && typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
    let tab = 'days';
    return {
        ...inner,
        render() {
            const root = el('div', range ? 'date3__datetime-range' : 'date3__datetime');
            const box = el('div', 'date3__times');
            times.forEach((t) => (t.render(), box.append(t.root)));
            if (!narrow) {
                root.append(inner.render(), box);
                return root;
            }
            const tabs = el('div', 'date3__tabs');
            tabs.setAttribute('role', 'group');
            for (const [name, text] of [['days', inst.messages.date], ['time', inst.messages.time]] as const) {
                const b = button('date3__tab', text);
                b.dataset.tab = name;
                // The popup refocuses the clicked header-style button by its action after re-rendering.
                b.dataset.action = `tab-${name}`;
                b.setAttribute('aria-pressed', String(tab === name));
                tabs.append(b);
            }
            root.append(tabs, tab === 'days' ? inner.render() : box);
            return root;
        },
        click(b) {
            if (b.dataset.tab) tab = b.dataset.tab;
            else inner.click?.(b);
        },
    };
});
