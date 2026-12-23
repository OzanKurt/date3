import type { Date3 } from '../core/Date3';
import { startOfDay } from '../core/calendar';
import { ISO, parseDate } from '../core/format';
import type { PopupView } from '../types';
import { placePopup, resolvePopupParent } from './position';
import { rangeList } from './ranges';
import { button, el, views, type PopupContext, type View, type ViewName } from './views';
import './days';
import './months';
import './time-digital';
import './time-dial';
import './time-clock';

const GAP = 4;

type JQueryLike = (el: Element) => { on(type: string, fn: () => void): unknown; off(type: string, fn: () => void): unknown };
let uid = 0;

/** Builds the popup for an open instance; Date3 destroys it on close. */
export function createPopup(inst: Date3): PopupView {
    const display = inst.display!;
    const m = inst.messages;
    const root = el('div', 'date3__popup');
    root.id = `date3-popup-${++uid}`;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'false');
    const body = el('div', 'date3__body');
    const footer = el('div', 'date3__footer');
    const today = button('date3__today', m.today);
    const now = button('date3__now', m.now);
    const clear = button('date3__clear', m.clear);
    // A single time or datetime fills in the current time instead of today.
    footer.append(inst.isRange || inst.options.mode === 'date' ? today : now, clear);
    // Picks wait for Apply when autoApply is off; Cancel and every other way of closing drop them.
    const waits = inst.waits;
    const cancel = button('date3__cancel', m.cancel);
    const apply = button('date3__apply', m.apply);
    if (waits) footer.append(cancel, apply);
    const presets = inst.isRange && !!inst.options.ranges;
    let ranges: HTMLElement | null = null;
    root.classList.toggle('is-range', inst.isRange);
    root.classList.toggle('has-ranges', presets);
    root.append(body, footer);
    resolvePopupParent(display, inst.options.appendTo).append(root);
    display.setAttribute('aria-expanded', 'true');
    display.setAttribute('aria-controls', root.id);

    const place = () => placePopup(display, root, GAP, inst.options.opens, inst.options.drops);

    let view: View;
    const ctx: PopupContext = {
        inst,
        state: { focus: startOfDay(inst.getDate() ?? new Date()) },
        show(name: ViewName) {
            view = views.get(name)!(ctx);
            render();
            focusActive();
        },
    };

    function render(): void {
        const node = view.render();
        // A view that keeps its root (the time view) updates it in place; re-inserting it would drop focus.
        if (body.firstChild !== node) body.replaceChildren(node);
        if (presets) {
            const list = rangeList(inst);
            if (ranges) ranges.replaceWith(list);
            else root.prepend(list);
            ranges = list;
        }
        // Apply needs both ends of a range pick that has started.
        apply.disabled = !!inst.anchor;
        root.setAttribute('aria-labelledby', `${root.id}-title`);
        body.querySelector('.date3__title')?.setAttribute('id', `${root.id}-title`);
        place();
    }

    function focusActive(): void {
        // The active cell may be disabled (a disabled value or today); fall back to the first enabled one.
        const active = body.querySelector<HTMLButtonElement>('.date3__grid [tabindex="0"]');
        let target = active?.disabled ? null : active;
        if (!target) {
            target = body.querySelector<HTMLButtonElement>('.date3__grid button:not(:disabled)');
            // A fully disabled grid: keep focus in the popup on its first control (prev), so Escape and Tab still work.
            if (!target) return focusables()[0]?.focus();
            // Keep the roving tabindex and the keyboard state on the cell that really has focus.
            if (active) active.tabIndex = -1;
            target.tabIndex = 0;
            if (target.dataset.date) ctx.state.focus = parseDate(target.dataset.date, ISO.date)!;
        }
        target.focus();
    }

    /** Tab order inside the popup: enabled controls not taken out by a roving tabindex, in DOM order. */
    const focusables = () =>
        [...root.querySelectorAll<HTMLElement>('button, input, select, textarea, [tabindex="0"]')].filter(
            (n) => n.tabIndex >= 0 && !(n as HTMLButtonElement).disabled && (n as HTMLInputElement).type !== 'hidden',
        );

    const on = (target: EventTarget, type: string, fn: (e: Event) => void, opts?: boolean) => inst.onOpen(target, type, fn, opts);
    const inside = (node: EventTarget | null) => node instanceof Node && (root.contains(node) || display.contains(node));

    on(root, 'click', (e) => {
        const b = (e.target as Element).closest<HTMLButtonElement>('button');
        if (!b || b.disabled) return;
        if (b === clear) return inst.pick(null);
        if (b === apply) return inst.apply();
        if (b === cancel) return inst.dismiss(true);
        if (b === now) return inst.pickTime(new Date(), 0, inst.options.autoApply, true);
        if (b.dataset.range !== undefined) return inst.preset(b.dataset.range);
        if (b.classList.contains('date3__custom')) return ctx.show('days');
        if (b === today) {
            const now = startOfDay(new Date());
            if (!inst.isDisabled(now)) return inst.pick(now);
            ctx.state.focus = now;
            return ctx.show('days');
        }
        const action = b.dataset.action;
        const before = view;
        view.click?.(b);
        // A pick has closed or re-rendered the popup and focused its cell, and a view switch has already rendered.
        if (view !== before || !root.isConnected || b.dataset.date) return;
        render();
        // Keep focus on a header button that was just used to page.
        if (action) body.querySelector<HTMLElement>(`[data-action="${action}"]`)?.focus();
    });
    on(root, 'keydown', (e) => {
        const k = e as KeyboardEvent;
        keyboard = true;
        if (k.key === 'Escape') {
            k.preventDefault();
            // An enclosing Bootstrap modal closes on Escape too.
            k.stopPropagation();
            return inst.dismiss(true);
        }
        if (k.key === 'Tab') {
            // Tab cycles through the popup's own controls in DOM order (header, active cell, footer). Leaving
            // past either end returns to the display, since the portaled popup's DOM position is elsewhere:
            // forward Tab is not prevented, so it continues from the display to the next field.
            const list = focusables();
            const target = k.target as HTMLElement;
            let at = list.indexOf(target);
            // A target outside the list (a cell that lost its roving tabindex) counts as the grid's roving cell.
            if (at < 0) at = list.indexOf(target.closest('.date3__grid')?.querySelector<HTMLElement>('[tabindex="0"]') as HTMLElement);
            if (at < 0) {
                k.preventDefault();
                return list[0]?.focus();
            }
            const next = at + (k.shiftKey ? -1 : 1);
            if (next >= list.length) return inst.dismiss(true);
            k.preventDefault();
            if (next < 0) return inst.dismiss(true);
            return list[next]!.focus();
        }
        const inGrid = (k.target as Element).closest('.date3__grid');
        if (inGrid && view.key?.(k)) {
            k.preventDefault();
            render();
            return focusActive();
        }
        // Buttons click on Enter and Space natively; doing it here keeps one path for every environment.
        if ((k.key === 'Enter' || k.key === ' ') && k.target instanceof HTMLButtonElement) {
            k.preventDefault();
            k.target.click();
        }
    });
    // Focus follows the preview only when the keyboard moved it, not when a pick refocused the grid's active cell.
    let keyboard = false;
    on(root, 'pointerdown', () => (keyboard = false));
    const hover = (e: Event) => {
        if (e.type === 'focusin' && !keyboard) return;
        const b = (e.target as Element).closest?.<HTMLButtonElement>('button[data-date]');
        if (b && body.contains(b)) view.hover?.(b);
    };
    on(root, 'mouseover', hover);
    on(root, 'focusin', hover);
    on(document, 'pointerdown', (e) => inside(e.target) || inst.dismiss(false), true);
    // Tab out of the display or the popup; a null target (a re-rendered button, a click on nothing) is not leaving.
    const leave = (e: Event) => {
        const next = (e as FocusEvent).relatedTarget;
        if (next && !inside(next)) inst.dismiss(false);
    };
    on(root, 'focusout', leave);
    on(display, 'focusout', leave);
    on(window, 'resize', place);
    on(window, 'scroll', place, true);
    const modal = display.closest('.modal');
    if (modal) {
        const hide = () => inst.dismiss(false);
        on(modal, 'hide.bs.modal', hide);
        // Bootstrap 4 triggers modal events through jQuery, which never calls native listeners.
        const jq = (window as unknown as { jQuery?: JQueryLike }).jQuery;
        if (jq) {
            jq(modal).on('hide.bs.modal', hide);
            inst.onOpenCleanup(() => jq(modal).off('hide.bs.modal', hide));
        }
    }

    // Not ctx.show(): opening from a focused display leaves focus where the user types.
    view = views.get(inst.options.mode === 'time' && views.has('time') ? 'time' : 'days')!(ctx);
    render();

    // The narrow-screen bottom sheet (date3.css) covers the lower viewport: scroll the field into the space above it.
    // scroll-margin makes every scroll container, a modal's included, leave room for the sheet.
    const reveal = () => {
        if (typeof matchMedia !== 'function' || !matchMedia('(max-width: 575.98px)').matches) return;
        const top = root.getBoundingClientRect().top;
        if (display.getBoundingClientRect().bottom <= top) return;
        const s = display.style;
        const prev = s.scrollMarginBottom;
        s.scrollMarginBottom = `${window.innerHeight - top + GAP}px`;
        display.scrollIntoView?.({ block: 'nearest' });
        s.scrollMarginBottom = prev;
    };
    reveal();
    // A virtual keyboard that resizes the viewport moves the sheet up.
    on(window, 'resize', reveal);

    return {
        root,
        render,
        focusActive,
        destroy() {
            root.remove();
            display.setAttribute('aria-expanded', 'false');
            display.removeAttribute('aria-controls');
        },
    };
}
