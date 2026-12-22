import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Date3 } from '../src';
import type { Date3Element } from '../src/element';
import '../src/element';
import { blur, mount } from './helpers';

const tick = () => new Promise((r) => setTimeout(r));
const make = (attrs: string) => {
    const form = mount(`<form><date3-input ${attrs}></date3-input></form>`) as HTMLFormElement;
    const el = form.querySelector('date3-input') as Date3Element;
    const shown = () => el.querySelector<HTMLInputElement>('.date3__display')!;
    return { form, el, shown, posted: () => new FormData(form).getAll('d') };
};

afterEach(async () => {
    document.body.innerHTML = '';
    await tick();
});

describe('<date3-input>', () => {
    it('posts through <date3-input>', () => {
        const { el, posted } = make('name="d" format="DD/MM/YYYY" value="02/01/2026"');
        expect(posted()).toEqual(['02/01/2026']);
        expect((el.date3 as Date3).getDate()?.getDate()).toBe(2);
    });
    it('maps attributes to options and the inner input', () => {
        const { el, shown } = make('mode="datetime" format="DD.MM.YYYY HH:mm" submit-format="YYYY-MM-DD HH:mm" min="2026-01-01 00:00" max="2026-12-31 00:00" locale="tr" required disabled placeholder="When" id="w"');
        expect(el.date3!.options).toMatchObject({ mode: 'datetime', submitFormat: 'YYYY-MM-DD HH:mm', min: '2026-01-01 00:00', max: '2026-12-31 00:00', locale: 'tr' });
        expect([shown().required, shown().disabled, shown().placeholder]).toEqual([true, true, 'When']);
        expect(el.date3!.input.id).toBe('w');
        expect(el.hasAttribute('id')).toBe(false);
    });
    it('round-trips value and follows attribute changes', async () => {
        const { el, shown, posted } = make('name="d" submit-format="YYYY-MM-DD" value="2026-01-02"');
        expect(shown().value).toBe('02.01.2026');
        el.value = '2026-03-04';
        expect([el.value, shown().value, ...posted()]).toEqual(['2026-03-04', '04.03.2026', '2026-03-04']);
        el.setAttribute('value', '2026-05-06');
        expect(el.value).toBe('2026-05-06');
        el.setAttribute('submit-format', 'DD/MM/YYYY');
        expect(el.value).toBe('06/05/2026');
        el.setAttribute('disabled', '');
        el.setAttribute('placeholder', 'Day');
        await tick();
        expect([shown().disabled, shown().placeholder]).toEqual([true, 'Day']);
    });
    it('takes a value before it is connected', () => {
        const el = document.createElement('date3-input') as Date3Element;
        el.setAttribute('value', '01.01.2026');
        el.value = '02.02.2026';
        expect(el.value).toBe('02.02.2026');
        mount('').append(el);
        expect(el.value).toBe('02.02.2026');
    });
    it('bubbles change from the inner input only', () => {
        const { el, shown } = make('name="d"');
        const change = vi.fn();
        const input = vi.fn();
        document.body.addEventListener('change', change);
        document.body.addEventListener('input', input);
        shown().value = '03.04.2026';
        shown().dispatchEvent(new Event('input', { bubbles: true }));
        shown().dispatchEvent(new Event('change', { bubbles: true }));
        expect(change).not.toHaveBeenCalled();
        expect(input).not.toHaveBeenCalled();
        blur(shown());
        expect(change).toHaveBeenCalledOnce();
        expect(change.mock.calls[0]![0].target).toBe(el.date3!.input);
        document.body.removeEventListener('change', change);
        document.body.removeEventListener('input', input);
    });
    it('survives a move, rebuilds after removal and drops cloned children', async () => {
        const { form, el, posted } = make('name="d" value="02.01.2026"');
        const first = el.date3;
        document.body.append(el);
        await tick();
        expect(el.date3).toBe(first);
        el.value = '03.01.2026';
        el.remove();
        await tick();
        expect(el.date3).toBeNull();
        expect(el.value).toBe('03.01.2026');
        form.append(el);
        expect(posted()).toEqual(['03.01.2026']);
        const clone = el.cloneNode(true) as Date3Element;
        el.replaceWith(clone);
        expect(posted()).toEqual(['02.01.2026']);
        expect(clone.querySelectorAll('input').length).toBe(2);
    });
    it('resets to the value attribute', async () => {
        const { form, el } = make('name="d" value="02.01.2026"');
        el.value = '09.09.2026';
        form.reset();
        await tick();
        expect(el.value).toBe('02.01.2026');
    });
});
