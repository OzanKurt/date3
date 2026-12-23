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

    /** The shown value with its hour, minute or second set, seconds dropped when the format has none. */
    const at = (unit: Unit, n: number, from = shown(inst, end)) => {
        const t = new Date(from);
        if (unit === 'hours') t.setHours(n);
        else if (unit === 'minutes') t.setMinutes(n);
        else t.setSeconds(n);
        return t;
    };
    /** True when no second of a value of this unit lies inside min and max, or its hour is not enabled. */
    const off = (unit: Unit, n: number, from?: Date) => {
        const a = at(unit, n, from);
        if (unit === 'hours' && hourOff(inst, n)) return true;
        if (unit !== 'seconds') a.setSeconds(0);
        if (unit === 'hours') a.setMinutes(0);
        const b = new Date(a.getTime() + (unit === 'hours' ? 3599e3 : unit === 'minutes' ? 59e3 : 0));
        return inst.outside(a, b);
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
            const n = current(unit, v);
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
            const toggle = wrap.appendChild(button('date3__ampm date3__clock-ampm', pm ? m.pm : m.am, `${m.am}/${m.pm}`));
            const other = at('hours', (v.getHours() + 12) % 24);
            toggle.disabled = values('hours', other).every((h) => off('hours', h));
        }
        root.replaceChildren(wrap);
    }

    /** Picks t and keeps focus on the unit (or the toggle) that changed it. */
    function pick(t: Date, focus: string, close = false): void {
        // pickTime has re-rendered the popup, this view included.
        inst.pickTime(fit(t), end, close);
        if (root.isConnected) root.querySelector<HTMLElement>(focus)?.focus();
    }

    /** Moves a unit by count enabled-or-not positions, then on to the next enabled value; wraps around. */
    function step(unit: Unit, dir: number, count = 1): void {
        const list = values(unit);
        const len = list.length;
        let i = list.indexOf(current(unit));
        for (let n = 0; n < len; n++) {
            i = (((i + dir * (n ? 1 : count)) % len) + len) % len;
            if (!off(unit, list[i]!)) return pick(at(unit, list[i]!), `[role=spinbutton][data-unit=${unit}]`);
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
        if (!off(unit, h)) pick(at(unit, h), `[role=spinbutton][data-unit=${unit}]`);
    }

    inst.onOpen(root, 'click', (e) => {
        const b = (e.target as Element).closest<HTMLButtonElement>('button');
        if (!b) return;
        e.stopPropagation();
        typed = '';
        if (b.disabled) return;
        if (b.dataset.unit) return step(b.dataset.unit as Unit, +b.dataset.dir!);
        // AM/PM: the same hour in the other half, or that half's first enabled hour.
        const t = at('hours', (shown(inst, end).getHours() + 12) % 24);
        const h = off('hours', t.getHours()) ? values('hours', t).find((x) => !off('hours', x)) : t.getHours();
        if (h !== undefined) pick(at('hours', h, t), '.date3__clock-ampm');
    });
    inst.onOpen(root, 'keydown', (e) => {
        const k = e as KeyboardEvent;
        const spin = (k.target as Element).closest<HTMLElement>('[role=spinbutton]');
        if (!spin) return;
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
                pick(at(unit, k.key === 'Home' ? ok[0]! : ok[ok.length - 1]!), `[role=spinbutton][data-unit=${unit}]`);
            }
        } else return;
        k.preventDefault();
        k.stopPropagation();
    });
    // Not passive: the wheel steps the unit instead of scrolling the page.
    inst.onOpen(
        root,
        'wheel',
        (e) => {
            const w = e as WheelEvent;
            const unit = (w.target as Element).closest<HTMLElement>('.date3__clock-col')?.querySelector<HTMLElement>('[role=spinbutton]');
            if (!unit || !w.deltaY) return;
            w.preventDefault();
            typed = '';
            if (!unit.hasAttribute('aria-disabled')) step(unit.dataset.unit as Unit, w.deltaY < 0 ? 1 : -1);
        },
        { passive: false },
    );
    return { root, render };
};

timeUis.clock = clock(false);
timeUis.lcd = clock(true);
