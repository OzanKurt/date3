import type { Date3 } from '../core/Date3';
import { sameDay } from '../core/calendar';
import { button, el } from './views';

/** Preset list shown next to the calendar; the preset matching the shown range, else "custom range", is active. */
export function rangeList(inst: Date3): HTMLElement {
    const [start, end] = inst.selection;
    const list = el('div', 'date3__ranges');
    let matched = false;
    const add = (b: HTMLButtonElement, active: boolean) => {
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
        list.append(b);
    };
    for (const [label, a, b] of inst.presets()) {
        const active: boolean = !matched && !!(start && end && a && b && sameDay(a, start) && sameDay(b, end));
        matched ||= active;
        const btn = button('date3__range', label);
        btn.dataset.range = label;
        add(btn, active);
    }
    add(button('date3__range date3__custom', inst.messages.customRange), !matched);
    return list;
}
