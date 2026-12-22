import { afterEach, describe, expect, it, vi } from 'vitest';
import { Date3, MESSAGES } from '../src';
import { click, key, make, mount } from './helpers';

afterEach(() => {
    // Instances hold document listeners; destroy them before the DOM goes.
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    delete (window as unknown as { jQuery?: unknown }).jQuery;
    document.body.innerHTML = '';
});

const cleanups = (d: Date3) => (d as unknown as { openCleanups: unknown[] }).openCleanups;

describe('popup', () => {
    it('opens on focus and renders the selected month', () => {
        const d = make({ value: '15.03.2026' });
        d.display!.focus();
        const pop = document.querySelector('.date3__popup')!;
        expect(pop.getAttribute('role')).toBe('dialog');
        expect(pop.getAttribute('aria-modal')).toBe('false');
        expect(pop.querySelector('.date3__title')!.textContent).toContain('2026');
        expect(pop.querySelector('[data-date="2026-03-15"]')!.classList.contains('is-selected')).toBe(true);
        // Focus stays in the display so the user can type.
        expect(document.activeElement).toBe(d.display);
    });
    it('opens with Alt+ArrowDown and moves focus into the grid', () => {
        const d = make({ value: '15.03.2026' });
        key(d.display!, 'ArrowDown', { altKey: true });
        expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-03-15');
        expect(document.activeElement!.getAttribute('tabindex')).toBe('0');
        expect(document.querySelectorAll('.date3__day[tabindex="0"]')).toHaveLength(1);
    });
    it('selects a day with the keyboard and closes', () => {
        const d = make({ value: '15.03.2026' });
        d.open();
        key(document.activeElement as HTMLElement, 'ArrowRight');
        key(document.activeElement as HTMLElement, 'Enter');
        expect(d.input.value).toBe('16.03.2026');
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(document.activeElement).toBe(d.display);
    });
    it('selects a day with the mouse and emits select and change', () => {
        const d = make({ value: '15.03.2026' });
        const events: string[] = [];
        d.on('select', () => events.push('select'));
        d.on('change', () => events.push('change'));
        d.open();
        click('[data-date="2026-03-20"]');
        expect(d.display!.value).toBe('20.03.2026');
        expect(events).toEqual(['change', 'select']);
    });
    it('skips disabled days when moving focus', () => {
        const d = make({ value: '14.03.2026', disabledDaysOfWeek: [0] }); // 15 March 2026 is a Sunday
        d.open();
        key(document.activeElement as HTMLElement, 'ArrowRight');
        expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-03-16');
        const sunday = document.querySelector<HTMLButtonElement>('[data-date="2026-03-22"]')!;
        expect(sunday.classList.contains('is-disabled')).toBe(true);
        sunday.click();
        expect(d.input.value).toBe('14.03.2026');
    });
    it('moves by week, to week start and end', () => {
        const d = make({ value: '18.03.2026', weekStart: 1 }); // a Wednesday
        d.open();
        const at = () => (document.activeElement as HTMLElement).dataset.date;
        key(document.activeElement as HTMLElement, 'ArrowDown');
        expect(at()).toBe('2026-03-25');
        key(document.activeElement as HTMLElement, 'Home');
        expect(at()).toBe('2026-03-23');
        key(document.activeElement as HTMLElement, 'End');
        expect(at()).toBe('2026-03-29');
        key(document.activeElement as HTMLElement, 'PageUp', { shiftKey: true });
        expect(at()).toBe('2025-03-29');
    });
    it('pages months and years from the header and keyboard', () => {
        const d = make({ value: '31.01.2026' });
        d.open();
        key(document.activeElement as HTMLElement, 'PageDown');
        expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-02-28');
        click('.date3__next');
        expect(document.querySelector('[data-date="2026-03-15"]')!.classList.contains('is-outside')).toBe(false);
        (document.querySelector('.date3__title') as HTMLButtonElement).click();
        expect(document.querySelector('.date3__months')).not.toBeNull();
        click('.date3__title');
        expect(document.querySelector('.date3__years')).not.toBeNull();
        click('[data-year="2020"]');
        click('[data-month="5"]');
        expect(document.querySelector('.date3__days [data-date="2020-06-15"]')).not.toBeNull();
    });
    it('closes on Escape and outside click and removes its listeners', () => {
        const d = make();
        d.open(); key(document.activeElement as HTMLElement, 'Escape');
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(document.activeElement).toBe(d.display);
        d.open(); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect((d as unknown as { openCleanups: unknown[] }).openCleanups).toHaveLength(0);
    });
    it('closes when focus tabs out', () => {
        const root = mount('<input id="a"><input id="b">');
        const d = new Date3(root.querySelector('#a')!);
        d.display!.focus();
        root.querySelector<HTMLInputElement>('#b')!.focus();
        expect(document.querySelector('.date3__popup')).toBeNull();
    });
    it('opens inside a focus-trapped modal', () => {
        const root = mount('<div class="modal show"><div class="modal-content"><input></div></div>');
        const d = new Date3(root.querySelector('input')!);
        d.open();
        expect(document.querySelector('.date3__popup')!.parentElement).toBe(root.querySelector('.modal-content'));
        // mount() returns the .modal itself here, so closest() rather than querySelector().
        root.closest('.modal')!.dispatchEvent(new Event('hide.bs.modal', { bubbles: true }));
        expect(document.querySelector('.date3__popup')).toBeNull();
    });
    it('uses Today and Clear', () => {
        const d = make({ value: '15.03.2026' });
        d.open(); (document.querySelector('.date3__clear') as HTMLButtonElement).click();
        expect(d.input.value).toBe('');
        d.open(); click('.date3__today');
        expect(d.getDate()!.toDateString()).toBe(new Date().toDateString());
    });
    it('removes the popup on destroy', () => {
        const d = make();
        d.open();
        d.destroy();
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(cleanups(d)).toHaveLength(0);
    });
    it('closes on a Bootstrap 4 modal hide triggered through jQuery', () => {
        (window as unknown as { jQuery: typeof $ }).jQuery = $;
        const root = mount('<div class="modal show"><div class="modal-content"><input></div></div>');
        const d = new Date3(root.querySelector('input')!);
        d.open();
        $(root.closest('.modal')!).trigger('hide.bs.modal');
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(cleanups(d)).toHaveLength(0);
    });
    it('keeps Escape from reaching an enclosing modal', () => {
        const root = mount('<div class="modal show"><div class="modal-content"><input></div></div>');
        const d = new Date3(root.querySelector('input')!);
        const seen: string[] = [];
        root.closest('.modal')!.addEventListener('keydown', (e) => seen.push((e as KeyboardEvent).key));
        d.open();
        key(document.activeElement as HTMLElement, 'Escape');
        expect(document.querySelector('.date3__popup')).toBeNull();
        d.display!.click();
        key(d.display!, 'Escape');
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(seen).toEqual([]);
    });
    it('tabs through the popup controls and closes past either end', () => {
        const d = make({ value: '15.03.2026' });
        const active = () => document.activeElement as HTMLElement;
        d.open();
        key(active(), 'Tab');
        expect(active().classList.contains('date3__today')).toBe(true);
        key(active(), 'Tab');
        expect(active().classList.contains('date3__clear')).toBe(true);
        key(active(), 'Tab', { shiftKey: true });
        key(active(), 'Tab', { shiftKey: true });
        expect(active().dataset.date).toBe('2026-03-15');
        key(active(), 'Tab', { shiftKey: true });
        expect(active().classList.contains('date3__next')).toBe(true);
        // Past the last control: closes, focus goes back to the display.
        click('.date3__clear');
        d.open();
        (document.querySelector('.date3__clear') as HTMLElement).focus();
        key(active(), 'Tab');
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(active()).toBe(d.display);
        // Before the first control: closes and stops on the display.
        d.open();
        (document.querySelector('.date3__prev') as HTMLElement).focus();
        const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
        active().dispatchEvent(e);
        expect(e.defaultPrevented).toBe(true);
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(active()).toBe(d.display);
    });
    it('does not open on a read-only field', () => {
        const root = mount('<input readonly value="15.03.2026">');
        const d = new Date3(root.querySelector('input')!);
        d.display!.focus();
        d.open();
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(d.input.value).toBe('15.03.2026');
    });
    it('re-renders an open popup when options change', () => {
        const d = make({ value: '15.03.2026' });
        d.open();
        expect(document.querySelector('[data-date="2026-03-18"]')!.classList.contains('is-disabled')).toBe(false);
        d.setOptions({ min: '20.03.2026' });
        expect(document.querySelector('[data-date="2026-03-18"]')!.classList.contains('is-disabled')).toBe(true);
        // Focus was in the grid: it stays in the popup, on an enabled cell.
        expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-03-20');
    });
    it('keeps focus in the popup when options disable the whole grid', () => {
        const d = make({ value: '15.03.2026' });
        d.open();
        d.setOptions({ min: '20.04.2026' });
        expect((document.activeElement as HTMLElement).classList.contains('date3__prev')).toBe(true);
        key(document.activeElement as HTMLElement, 'Escape');
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(document.activeElement).toBe(d.display);
    });
    it('tabs from a grid cell outside the tab order as from the roving cell', () => {
        const d = make({ value: '15.03.2026' });
        d.open();
        const other = document.querySelector<HTMLElement>('[data-date="2026-03-20"]')!;
        other.focus();
        key(other, 'Tab');
        expect((document.activeElement as HTMLElement).classList.contains('date3__today')).toBe(true);
        other.focus();
        key(other, 'Tab', { shiftKey: true });
        expect((document.activeElement as HTMLElement).classList.contains('date3__next')).toBe(true);
    });
    it('tabs through the months view', () => {
        make({ value: '15.03.2026' }).open();
        click('.date3__title');
        (document.querySelector('.date3__months [tabindex="0"]') as HTMLElement).focus();
        expect((document.activeElement as HTMLElement).dataset.month).toBe('2');
        key(document.activeElement as HTMLElement, 'Tab');
        expect((document.activeElement as HTMLElement).classList.contains('date3__today')).toBe(true);
        key(document.activeElement as HTMLElement, 'Tab', { shiftKey: true });
        key(document.activeElement as HTMLElement, 'Tab', { shiftKey: true });
        expect((document.activeElement as HTMLElement).classList.contains('date3__next')).toBe(true);
    });
    it('moves keyboard state to the fallback cell when the active day is disabled', () => {
        const d = make({ value: '15.03.2026', disabledDaysOfWeek: [0], weekStart: 0 }); // the grid starts on Sunday 1 March
        d.open();
        expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-03-02');
        expect(document.querySelectorAll('.date3__day[tabindex="0"]')).toHaveLength(1);
        key(document.activeElement as HTMLElement, 'ArrowRight');
        expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-03-03');
    });
    it('has no view above years', () => {
        make({ value: '15.03.2026' }).open();
        click('.date3__title');
        click('.date3__title');
        expect((document.querySelector('.date3__years .date3__title') as HTMLButtonElement).disabled).toBe(true);
    });
    it('scrolls the field above the bottom sheet on narrow screens only', () => {
        const calls: string[] = [];
        const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
        const rect = proto.getBoundingClientRect;
        let fieldBottom = 520;
        proto.scrollIntoView = function (this: HTMLElement) {
            calls.push(this.style.scrollMarginBottom);
        };
        proto.getBoundingClientRect = function (this: HTMLElement) {
            const sheet = this.classList.contains('date3__popup');
            return { top: sheet ? 500 : fieldBottom - 30, bottom: sheet ? 768 : fieldBottom, left: 0, right: 100, width: 100, height: 30 } as DOMRect;
        };
        let narrow = true;
        vi.stubGlobal('matchMedia', (q: string) => ({ matches: narrow && q.includes('max-width') }));
        try {
            const d = make({ value: '15.03.2026' });
            d.open();
            expect(calls).toEqual([`${window.innerHeight - 500 + 4}px`]);
            expect(d.display!.style.scrollMarginBottom).toBe('');
            window.dispatchEvent(new Event('resize'));
            expect(calls).toHaveLength(2);
            d.close();
            fieldBottom = 400;
            d.open();
            expect(calls).toHaveLength(2);
            d.close();
            fieldBottom = 520;
            narrow = false;
            d.open();
            expect(calls).toHaveLength(2);
            d.close();
            window.dispatchEvent(new Event('resize'));
            expect(calls).toHaveLength(2);
        } finally {
            delete proto.scrollIntoView;
            proto.getBoundingClientRect = rect;
            vi.unstubAllGlobals();
        }
    });
    it('labels the years paging buttons as twelve years in every locale', () => {
        for (const locale of ['en', 'tr', 'de', 'fr', 'es'] as const) {
            const d = make({ value: '15.03.2026', locale });
            d.open();
            click('.date3__title');
            click('.date3__title');
            const label = (s: string) => document.querySelector(`.date3__years ${s}`)!.getAttribute('aria-label');
            expect([label('.date3__prev'), label('.date3__next')]).toEqual([MESSAGES[locale].prevYears, MESSAGES[locale].nextYears]);
            expect(MESSAGES[locale].prevYears).not.toBe(MESSAGES[locale].prevYear);
            d.destroy();
        }
    });
});
