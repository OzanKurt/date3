import { hasSeconds, is12h } from '../core/format';
import { hourOff, pad, shown, timeRoot, timeUis, type TimeUi } from './time-digital';
import { button, el } from './views';

type Unit = 'hours' | 'minutes' | 'seconds';

/** Lit segments of each digit, a to g clockwise from the top, g in the middle. */
const SEGMENTS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];

/** One seven-segment digit; the spinbutton around it carries the value. */
function digit(n: string): HTMLElement {
    const d = el('span', 'date3__seg-digit');
    for (const s of 'abcdefg') d.append(el('span', `date3__seg date3__seg-${s}${SEGMENTS[+n]!.includes(s) ? ' is-on' : ''}`));
    return d;
}

/** Updates a to look like b, keeping a's nodes where the structure matches, so focus inside never leaves. */
function morph(a: Element, b: Element): void {
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    if (b.children.length && a.children.length === b.children.length) [...a.children].forEach((c, i) => morph(c, b.children[i]!));
    else if (!a.isEqualNode(b)) a.replaceChildren(...b.childNodes);
}

/**
 * Digital clock: a number per part of the format with up and down buttons, and AM/PM for 12-hour formats.
 * Arrows step by one (minutes by minuteStep), PageUp/PageDown by ten minutes or seconds (an hour for hours),
 * Home/End go to the first and last enabled value, digits type a value, the wheel steps. Values wrap around.
 */
const clock = (lcd: boolean): TimeUi => (inst, end) => {
    const root = timeRoot(inst, end);
    /** Digits typed into the focused unit so far, like a native time input. */
    let typed = '';
    let typedIn = '';
    /** Set while a pick re-renders, so the focus moves it causes do not count as leaving a unit. */
    let picking = false;
    /** Wheel distance in pixels not yet turned into a step. */
    let wheel = 0;
    let wheelUnit = '';
    const spinOf = (unit: Unit) => `[role=spinbutton][data-unit=${unit}]`;

    /** The shown value with its hour, minute or second set, seconds dropped when the format has none. */
    const at = (unit: Unit, n: number, from = shown(inst, end)) => {
        const t = new Date(from);
        if (unit === 'hours') t.setHours(n);
        else if (unit === 'minutes') t.setMinutes(n);
        else t.setSeconds(n);
        return t;
    };
    /**
     * True when no second of a value of this unit lies inside min and max. An hour is off when it is not enabled,
     * does not exist on the day (a DST gap), or has no stepped minute inside min and max.
     */
    const off = (unit: Unit, n: number, from?: Date): boolean => {
        const a = at(unit, n, from);
        if (unit === 'hours') return hourOff(inst, n) || a.getHours() !== n || values('minutes').every((mm) => off('minutes', mm, a));
        if (unit === 'minutes') a.setSeconds(0);
        // Without seconds in the format a minute commits at :00, so only that second counts.
        return inst.outside(a, new Date(a.getTime() + (unit === 'minutes' && hasSeconds(inst.format) ? 59e3 : 0)));
    };
    /** Values of a unit in stepping order; 12-hour hours run 1 to 12 within the shown half of the day. */
    const values = (unit: Unit, from = shown(inst, end)): number[] => {
        if (unit === 'seconds') return Array.from({ length: 60 }, (_, i) => i);
        if (unit === 'minutes') return Array.from({ length: Math.ceil(60 / inst.options.minuteStep) }, (_, i) => i * inst.options.minuteStep);
        if (!is12h(inst.format)) return Array.from({ length: 24 }, (_, i) => i);
        const half = from.getHours() >= 12 ? 12 : 0;
        return Array.from({ length: 12 }, (_, i) => ((i + 1) % 12) + half);
    };
    const current = (unit: Unit, v = shown(inst, end)) =>
        unit === 'hours' ? v.getHours() : unit === 'seconds' ? v.getSeconds() : v.getMinutes() - (v.getMinutes() % inst.options.minuteStep);
    /** Moves the hour's minutes and seconds into min and max when the new hour cuts them off. */
    function fit(t: Date): Date {
        // Checked as pickTime commits it: minutes on the step, no seconds without them in the format.
        t = at('minutes', current('minutes', t), t);
        if (!hasSeconds(inst.format)) t.setSeconds(0);
        for (const unit of ['minutes', 'seconds'] as const) {
            if (unit === 'seconds' && !hasSeconds(inst.format)) break;
            if (!off(unit, current(unit, t), t)) continue;
            const ok = values(unit).filter((n) => !off(unit, n, t));
            // Below min the first enabled value is nearest, above max the last.
            if (ok.length) t = at(unit, current(unit, t) < ok[0]! ? ok[0]! : ok[ok.length - 1]!, t);
        }
        return t;
    }

    function render(): void {
        const m = inst.messages;
        const v = shown(inst, end);
        const twelve = is12h(inst.format);
        const pm = v.getHours() >= 12;
        const units: Unit[] = hasSeconds(inst.format) ? ['hours', 'minutes', 'seconds'] : ['hours', 'minutes'];
        const wrap = el('div', `date3__clock${lcd ? ' date3__clock--lcd' : ''}`);
        units.forEach((unit, i) => {
            if (i) {
                const colon = wrap.appendChild(el('span', 'date3__clock-colon', lcd ? '' : ':'));
                colon.setAttribute('aria-hidden', 'true');
            }
            const label = m[unit];
            // An off-step minute (set from outside) shows as it is; stepping moves it onto the steps.
            const n = unit === 'minutes' ? v.getMinutes() : current(unit, v);
            const shownN = unit === 'hours' && twelve ? n % 12 || 12 : n;
            const none = values(unit).every((x) => off(unit, x));
            const col = wrap.appendChild(el('div', 'date3__clock-col'));
            const up = button('date3__clock-up', '▴', m.increase.replace('{unit}', label));
            const down = button('date3__clock-down', '▾', m.decrease.replace('{unit}', label));
            const spin = el('div', 'date3__clock-unit', lcd ? '' : pad(shownN));
            for (const b of [up, down]) {
                b.tabIndex = -1;
                b.disabled = none;
                b.dataset.unit = unit;
            }
            up.dataset.dir = '1';
            down.dataset.dir = '-1';
            spin.dataset.unit = unit;
            spin.tabIndex = 0;
            spin.setAttribute('role', 'spinbutton');
            spin.setAttribute('aria-label', label);
            spin.setAttribute('aria-valuenow', String(shownN));
            spin.setAttribute('aria-valuemin', unit === 'hours' && twelve ? '1' : '0');
            spin.setAttribute('aria-valuemax', unit === 'hours' ? (twelve ? '12' : '23') : '59');
            spin.setAttribute('aria-valuetext', unit === 'hours' && twelve ? `${pad(shownN)} ${pm ? m.pm : m.am}` : pad(shownN));
            if (none) spin.setAttribute('aria-disabled', 'true');
            if (lcd) {
                const digits = spin.appendChild(el('span', 'date3__seg-number'));
                digits.setAttribute('aria-hidden', 'true');
                for (const c of pad(shownN)) digits.append(digit(c));
            }
            col.append(up, spin, down);
        });
        if (twelve) {
            const toggle = wrap.appendChild(button('date3__ampm date3__clock-ampm', pm ? m.pm : m.am, `${pm ? m.pm : m.am}, ${m.am}/${m.pm}`));
            const other = at('hours', (v.getHours() + 12) % 24);
            toggle.disabled = values('hours', other).every((h) => off('hours', h));
        }
        // Same shape: update in place, so the focused unit stays the same node and is not announced afresh.
        const old = root.firstElementChild;
        if (old?.className === wrap.className && old.children.length === wrap.children.length) morph(old, wrap);
        else root.replaceChildren(wrap);
    }

    /** Picks t; focus (a selector) moves to the control that changed it, null leaves focus alone. */
    function pick(t: Date, focus: string | null, close = false): void {
        picking = true;
        try {
            // pickTime has re-rendered the popup, this view included.
            inst.pickTime(fit(t), end, close);
            if (focus && root.isConnected) root.querySelector<HTMLElement>(focus)?.focus();
        } finally {
            picking = false;
        }
    }

    /** Moves a unit by count enabled-or-not positions, then on to the next enabled value; wraps around. */
    function step(unit: Unit, dir: number, count = 1, focus: string | null = spinOf(unit)): void {
        const list = values(unit);
        const len = list.length;
        let i = list.indexOf(current(unit));
        // Down from an off-step minute lands on the step below it first.
        if (dir < 0 && unit === 'minutes' && shown(inst, end).getMinutes() !== list[i]) i++;
        for (let n = 0; n < len; n++) {
            i = (((i + dir * (n ? 1 : count)) % len) + len) % len;
            if (!off(unit, list[i]!)) return pick(at(unit, list[i]!), focus);
        }
    }

    function type(unit: Unit, d: string): void {
        const twelve = unit === 'hours' && is12h(inst.format);
        const max = unit === 'hours' ? (twelve ? 12 : 23) : 59;
        if (typedIn !== unit) typed = '';
        typedIn = unit;
        typed += d;
        const n = +typed;
        // A first digit that cannot start a two-digit value is complete on its own.
        if (typed.length > 1 || n * 10 > max) typed = '';
        if (twelve ? n < 1 || n > 12 : n > max) return;
        const h = twelve ? (n % 12) + (shown(inst, end).getHours() >= 12 ? 12 : 0) : n;
        if (!off(unit, h)) pick(at(unit, h), spinOf(unit));
    }

    inst.onOpen(root, 'click', (e) => {
        const b = (e.target as Element).closest<HTMLButtonElement>('button');
        if (!b) return;
        e.stopPropagation();
        typed = '';
        if (b.disabled) return;
        // The button keeps focus, so a screen reader user can press it again.
        if (b.dataset.unit) return step(b.dataset.unit as Unit, +b.dataset.dir!, 1, `.${b.classList[0]}[data-unit=${b.dataset.unit}]`);
        // AM/PM: the same hour in the other half, or that half's first enabled hour.
        const t = at('hours', (shown(inst, end).getHours() + 12) % 24);
        const h = off('hours', t.getHours()) ? values('hours', t).find((x) => !off('hours', x)) : t.getHours();
        if (h !== undefined) pick(at('hours', h, t), '.date3__clock-ampm');
    });
    inst.onOpen(root, 'keydown', (e) => {
        const k = e as KeyboardEvent;
        const spin = (k.target as Element).closest<HTMLElement>('[role=spinbutton]');
        // Shortcuts with a modifier belong to the browser.
        if (!spin || k.ctrlKey || k.metaKey || k.altKey) return;
        const unit = spin.dataset.unit as Unit;
        const page = unit === 'hours' ? 1 : Math.max(1, Math.round(10 / (unit === 'minutes' ? inst.options.minuteStep : 1)));
        const moves: Record<string, [number, number]> = { ArrowUp: [1, 1], ArrowDown: [-1, 1], PageUp: [1, page], PageDown: [-1, page] };
        const disabled = spin.hasAttribute('aria-disabled');
        if (/^\d$/.test(k.key)) {
            if (!disabled) type(unit, k.key);
        } else if (k.key === 'Enter') {
            typed = '';
            inst.pickTime(shown(inst, end), end, true);
        } else if (moves[k.key] || k.key === 'Home' || k.key === 'End') {
            typed = '';
            if (disabled) {
                // Nothing to step to.
            } else if (moves[k.key]) step(unit, ...moves[k.key]!);
            else {
                const ok = values(unit).filter((n) => !off(unit, n));
                pick(at(unit, k.key === 'Home' ? ok[0]! : ok[ok.length - 1]!), spinOf(unit));
            }
        } else return;
        k.preventDefault();
        k.stopPropagation();
    });
    // Leaving a unit drops its typed digits, as a native time input does.
    inst.onOpen(root, 'focusout', () => picking || (typed = ''));
    // Not passive: the wheel steps the unit instead of scrolling the page. Ctrl or Cmd with the wheel zooms.
    inst.onOpen(
        root,
        'wheel',
        (e) => {
            const w = e as WheelEvent;
            const unit = (w.target as Element).closest<HTMLElement>('.date3__clock-col')?.querySelector<HTMLElement>('[role=spinbutton]');
            if (!unit || !w.deltaY || w.ctrlKey || w.metaKey) return;
            w.preventDefault();
            typed = '';
            // Lines and pages to pixels; a trackpad's stream of small deltas adds up to one step per 50px.
            const px = w.deltaY * (w.deltaMode === 1 ? 20 : w.deltaMode === 2 ? 400 : 1);
            const name = unit.dataset.unit as Unit;
            // A partial delta does not carry over to another unit, nor to the other direction.
            wheel = wheelUnit === name && Math.sign(wheel) === Math.sign(px) ? wheel + px : px;
            wheelUnit = name;
            if (Math.abs(wheel) < 50 || unit.hasAttribute('aria-disabled')) return;
            const dir = wheel < 0 ? 1 : -1;
            wheel = 0;
            // Scrolling over the popup does not pull focus out of the field, nor drop focus that was in the popup.
            const had = document.activeElement as HTMLElement | null;
            const popup = root.closest('.date3__popup');
            const mine = root.contains(had);
            const inside = !!had && !!popup?.contains(had);
            step(name, dir, 1, mine ? spinOf(name) : null);
            if (mine || !inside || !had || !popup || document.activeElement === had) return;
            // The re-render replaced or re-inserted it: the same node if still there, else the same day, else this unit.
            const day = had.dataset.date;
            const same = had.isConnected ? had : day ? popup.querySelector<HTMLElement>(`[data-date="${day}"]`) : null;
            (same ?? root.querySelector<HTMLElement>(spinOf(name)))?.focus();
        },
        { passive: false },
    );
    return { root, render };
};

timeUis.clock = clock(false);
timeUis.lcd = clock(true);
