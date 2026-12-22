import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Date3 } from '../src';
import { blur, click, key, make, mount, typeText } from './helpers';

beforeEach(() => {
    // Only Date: the form reset handler relies on a real setTimeout.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 2, 15));
});

afterEach(() => {
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
    vi.useRealTimers();
});

const day = (iso: string) => document.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`)!;

describe('range', () => {
    it('picks a range with two clicks and swaps a backwards pick', () => {
        const d = make({ mode: 'range' });
        d.open();
        click('[data-date="2026-03-20"]'); click('[data-date="2026-03-10"]');
        expect(d.input.value).toBe('10.03.2026 - 20.03.2026');
    });
    it('emits select after the first click and change after the second', () => {
        const d = make({ mode: 'range' }); const sel = vi.fn(), ch = vi.fn();
        d.on('select', sel); d.on('change', ch); d.open();
        click('[data-date="2026-03-10"]');
        expect([sel.mock.calls.length, ch.mock.calls.length]).toEqual([1, 0]);
    });
    it('writes the end into endInput', () => {
        const root = mount('<input id="a"><input id="b">');
        const d = new Date3(root.querySelector('#a')!, { mode: 'range', endInput: '#b' });
        d.setRange('2026-03-10', '2026-03-12');
        expect([root.querySelector<HTMLInputElement>('#a')!.value, root.querySelector<HTMLInputElement>('#b')!.value]).toEqual(['10.03.2026', '12.03.2026']);
    });
    it('applies a preset range', () => {
        const d = make({ mode: 'range', ranges: { Week: [new Date(2026, 2, 9), new Date(2026, 2, 15)] } });
        d.open(); click('[data-range="Week"]');
        expect(d.input.value).toBe('09.03.2026 - 15.03.2026');
    });
    it('waits for Apply when autoApply is off and restores on Cancel', () => {
        const d = make({ mode: 'range', autoApply: false, value: '01.03.2026 - 02.03.2026' });
        d.open(); click('[data-date="2026-03-10"]'); click('[data-date="2026-03-11"]'); click('.date3__cancel');
        expect(d.input.value).toBe('01.03.2026 - 02.03.2026');
    });
    it('parses a typed range', () => {
        const d = make({ mode: 'range' });
        typeText(d.display!, '01.03.2026 - 05.03.2026'); blur(d.display!);
        expect(d.getRange().map((x) => x?.getDate())).toEqual([1, 5]);
    });

    it('keeps the popup open after the first pick and closes after the second', () => {
        const d = make({ mode: 'range' });
        const sel = vi.fn();
        d.on('select', sel);
        d.open();
        click('[data-date="2026-03-10"]');
        expect(document.querySelector('.date3__popup')).not.toBeNull();
        expect(day('2026-03-10').classList.contains('is-selected')).toBe(true);
        expect(sel.mock.calls[0]![0].range.map((x: Date | null) => x?.getDate() ?? null)).toEqual([10, null]);
        click('[data-date="2026-03-12"]');
        expect(document.querySelector('.date3__popup')).toBeNull();
        expect(sel).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(d.display);
    });
    it('renders two months and marks the committed range', () => {
        const d = make({ mode: 'range', value: '10.03.2026 - 12.03.2026' });
        d.open();
        expect(document.querySelectorAll('.date3__grid')).toHaveLength(2);
        expect(document.querySelector('.date3__caption')!.textContent).toContain('2026');
        expect(document.querySelectorAll('.date3__grid [tabindex="0"]')).toHaveLength(1);
        expect(day('2026-03-10').classList.contains('is-range-start')).toBe(true);
        expect(day('2026-03-11').classList.contains('is-in-range')).toBe(true);
        expect(day('2026-03-12').classList.contains('is-range-end')).toBe(true);
        expect(document.querySelector('[data-date="2026-04-20"]')).not.toBeNull();
    });
    it('previews the range on hover and on keyboard focus', () => {
        const d = make({ mode: 'range' });
        d.open();
        click('[data-date="2026-03-10"]');
        day('2026-03-13').dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        expect(['2026-03-11', '2026-03-13', '2026-03-14'].map((x) => day(x).classList.contains('is-in-range'))).toEqual([true, true, false]);
        // Focus is on the picked day; moving it right previews to the 11th only.
        key(document.activeElement as HTMLElement, 'ArrowRight');
        expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-03-11');
        expect(['2026-03-11', '2026-03-12'].map((x) => day(x).classList.contains('is-in-range'))).toEqual([true, false]);
    });
    it('picks both ends with Enter', () => {
        const d = make({ mode: 'range', value: '10.03.2026 - 10.03.2026' });
        d.open();
        key(document.activeElement as HTMLElement, 'Enter');
        expect(document.querySelector('.date3__popup')).not.toBeNull();
        key(document.activeElement as HTMLElement, 'ArrowRight');
        key(document.activeElement as HTMLElement, 'ArrowRight');
        key(document.activeElement as HTMLElement, 'Enter');
        expect(d.input.value).toBe('10.03.2026 - 12.03.2026');
    });
    it('never ends a range on a disabled day but allows spanning one', () => {
        const d = make({ mode: 'range', disabledDates: ['2026-03-11'] });
        d.open();
        click('[data-date="2026-03-10"]');
        d.pick(new Date(2026, 2, 11));
        expect(d.input.value).toBe('');
        click('[data-date="2026-03-12"]');
        expect(d.input.value).toBe('10.03.2026 - 12.03.2026');
        expect(d.display!.validationMessage).toBe('');
    });
    it('commits on Apply and emits change once', () => {
        const d = make({ mode: 'range', autoApply: false });
        const ch = vi.fn();
        d.on('change', ch);
        d.open();
        click('[data-date="2026-03-10"]');
        expect(document.querySelector<HTMLButtonElement>('.date3__apply')!.disabled).toBe(true);
        click('[data-date="2026-03-11"]');
        expect(d.input.value).toBe('');
        expect(document.querySelector('.date3__popup')).not.toBeNull();
        expect(day('2026-03-11').classList.contains('is-range-end')).toBe(true);
        click('.date3__apply');
        expect(d.input.value).toBe('10.03.2026 - 11.03.2026');
        expect(ch).toHaveBeenCalledTimes(1);
        expect(document.querySelector('.date3__popup')).toBeNull();
    });
    it('discards the draft on Escape without a change', () => {
        const d = make({ mode: 'range', autoApply: false, value: '01.03.2026 - 02.03.2026' });
        const ch = vi.fn();
        d.on('change', ch);
        d.open();
        click('[data-date="2026-03-10"]'); click('[data-date="2026-03-11"]');
        key(document.activeElement as HTMLElement, 'Escape');
        expect(d.input.value).toBe('01.03.2026 - 02.03.2026');
        d.open();
        expect(day('2026-03-01').classList.contains('is-range-start')).toBe(true);
        expect(day('2026-03-10').classList.contains('is-selected')).toBe(false);
        expect(ch).not.toHaveBeenCalled();
    });
    it('lists presets with a custom range entry and marks the active one', () => {
        const d = make({ mode: 'range', value: '09.03.2026 - 15.03.2026', ranges: { Week: ['2026-03-09', '2026-03-15'], Today: [new Date(), new Date()] } });
        d.open();
        const buttons = [...document.querySelectorAll<HTMLButtonElement>('.date3__ranges button')];
        expect(buttons.map((b) => b.textContent)).toEqual(['Week', 'Today', 'Custom range']);
        expect(buttons.map((b) => b.classList.contains('is-active'))).toEqual([true, false, false]);
        click('.date3__custom');
        expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-03-09');
    });
    it('drops a started pick when the value is set from outside', () => {
        const d = make({ mode: 'range' });
        d.open();
        click('[data-date="2026-03-10"]');
        d.setRange('2026-03-01', '2026-03-02');
        click('[data-date="2026-03-12"]');
        expect(d.input.value).toBe('01.03.2026 - 02.03.2026');
        expect(document.querySelector('.date3__popup')).not.toBeNull();
    });
    it('keeps a started pick through setOptions', () => {
        const d = make({ mode: 'range' });
        d.open();
        click('[data-date="2026-03-10"]');
        d.setOptions({ disabledDates: () => false });
        click('[data-date="2026-03-12"]');
        expect(d.input.value).toBe('10.03.2026 - 12.03.2026');
    });
    it('keeps a pick waiting for Apply through setOptions', () => {
        const d = make({ mode: 'range', autoApply: false });
        d.open();
        click('[data-date="2026-03-10"]'); click('[data-date="2026-03-12"]');
        d.setOptions({ disabledDates: () => false });
        expect(document.querySelector<HTMLButtonElement>('.date3__apply')!.disabled).toBe(false);
        click('.date3__apply');
        expect(d.input.value).toBe('10.03.2026 - 12.03.2026');
    });
    it('drops a pick waiting for Apply that setOptions disables', () => {
        const d = make({ mode: 'range', autoApply: false, value: '01.03.2026 - 02.03.2026' });
        d.open();
        click('[data-date="2026-03-10"]'); click('[data-date="2026-03-12"]');
        d.setOptions({ disabledDates: (x: Date) => x.getDate() === 10 });
        click('.date3__apply');
        expect(d.input.value).toBe('01.03.2026 - 02.03.2026');
    });
    it('drops a range anchor that setOptions disables', () => {
        const d = make({ mode: 'range' });
        d.open();
        click('[data-date="2026-03-10"]');
        d.setOptions({ disabledDates: (x: Date) => x.getDate() === 10 });
        click('[data-date="2026-03-12"]');
        expect(d.input.value).toBe('');
        click('[data-date="2026-03-14"]');
        expect(d.input.value).toBe('12.03.2026 - 14.03.2026');
    });
    it('keeps a datetime pick waiting for Apply through a harmless setOptions', () => {
        const d = make({ mode: 'datetime', autoApply: false, value: '15.03.2026 10:00' });
        d.open(); click('[data-date="2026-03-16"]'); click('.date3__col-hours [data-value="14"]');
        d.setOptions({ disabledDates: () => false });
        expect(d.input.value).toBe('15.03.2026 10:00');
        click('.date3__apply');
        expect(d.input.value).toBe('16.03.2026 14:00');
    });
    it('drops a started pick when setOptions changes the mode', () => {
        const d = make({ mode: 'range' });
        d.open();
        click('[data-date="2026-03-10"]');
        d.setOptions({ mode: 'date' });
        expect(d.getRange()).toEqual([null, null]);
        expect(d.selection).toEqual([null, null]);
    });
    it('does not preview from the cell focused after a pick in the second month', () => {
        const d = make({ mode: 'range' });
        d.open();
        click('[data-date="2026-04-20"]');
        expect(document.querySelectorAll('.is-in-range')).toHaveLength(0);
    });
    it('keeps the times of day in a datetime range', () => {
        const d = make({ mode: 'datetime-range', value: '01.03.2026 08:00 - 02.03.2026 17:30' });
        d.open();
        click('[data-date="2026-03-20"]'); click('[data-date="2026-03-10"]');
        expect(d.input.value).toBe('10.03.2026 08:00 - 20.03.2026 17:30');
    });
    it('shows no Apply or Cancel when autoApply is on', () => {
        make({ mode: 'range' }).open();
        expect(document.querySelector('.date3__apply, .date3__cancel')).toBeNull();
    });
});
