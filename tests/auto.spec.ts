import { afterEach, describe, expect, it, vi } from 'vitest';
import { Date3, autoInit, date3, fromDataset } from '../src';
import { mount } from './helpers';

let stop = () => {};
/** Lets the MutationObserver deliver. */
const tick = () => new Promise((r) => setTimeout(r));
const marked = (value = '') => {
    const el = document.createElement('input');
    el.dataset.date3 = value;
    return el;
};

afterEach(() => {
    stop();
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

describe('autoInit()', () => {
    it('inits data-date3 inputs, including ones added later', async () => {
        mount('<input data-date3="range" data-date3-format="YYYY-MM-DD">');
        stop = autoInit();
        const first = document.querySelector('input')!;
        expect(Date3.get(first)!.options).toMatchObject({ mode: 'range', format: 'YYYY-MM-DD' });
        const late = marked();
        document.body.append(late);
        await Promise.resolve();
        expect(Date3.get(late)).toBeDefined();
        late.remove();
        await Promise.resolve();
        expect(Date3.get(late)).toBeUndefined();
        expect(late.type).toBe('text');
        expect(document.querySelectorAll('.date3__display').length).toBe(1);
    });
    it('destroys inputs inside a removed subtree, keeps moved ones and re-inits re-added ones', async () => {
        const root = mount('<section><div><input data-date3></div></section>');
        stop = autoInit();
        const input = root.querySelector('input')!;
        const instance = Date3.get(input);
        const box = input.parentElement!;
        document.body.append(box);
        await tick();
        expect(Date3.get(input)).toBe(instance);
        box.remove();
        await tick();
        expect(Date3.get(input)).toBeUndefined();
        document.body.append(box);
        await tick();
        expect(Date3.get(input)).toBeDefined();
        expect(box.querySelectorAll('.date3__display').length).toBe(1);
    });
    it('leaves templates, explicit instances and non-inputs alone', async () => {
        const root = mount('<template><input data-date3></template><div data-date3></div><input class="own">');
        const own = date3('.own') as Date3;
        stop = autoInit();
        const inTemplate = marked();
        const template = document.createElement('template');
        template.append(inTemplate);
        document.body.append(template);
        await tick();
        expect(Date3.get(inTemplate)).toBeUndefined();
        expect(root.querySelector('.date3__display:not(.own)')).toBeNull();
        own.input.remove();
        await tick();
        expect(Date3.get(own.input)).toBe(own);
    });
    it('destroys only the instances it made', async () => {
        const root = mount('<div><input data-date3 class="own"><input data-date3 class="made"></div>');
        const [own, made] = Array.from(root.querySelectorAll('input'));
        const explicit = date3(own!) as Date3;
        stop = autoInit();
        expect(Date3.get(made!)).toBeDefined();
        own!.remove();
        made!.remove();
        await tick();
        expect(Date3.get(own!)).toBe(explicit);
        expect(Date3.get(made!)).toBeUndefined();
        explicit.destroy();
    });
    it('reports bad JSON and goes on', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const root = mount('<input data-date3="{nope"><input data-date3="time">');
        stop = autoInit();
        expect(error).toHaveBeenCalledOnce();
        expect(Date3.get(root.querySelectorAll('input')[1]!)!.options.mode).toBe('time');
    });
    it('stops watching', async () => {
        autoInit()();
        const late = marked();
        document.body.append(late);
        await tick();
        expect(Date3.get(late)).toBeUndefined();
    });
});

describe('fromDataset()', () => {
    const read = (html: string) => fromDataset(mount(html).querySelector('input')!);

    it('reads JSON options', () => {
        expect(read('<input data-date3=\'{"mode":"time","minuteStep":5}\'>')).toEqual({ mode: 'time', minuteStep: 5 });
    });
    it('types the scalar attributes and lets them override JSON', () => {
        const attrs = 'data-date3-minute-step="15" data-date3-auto-apply="false" data-date3-min="2026" data-date3-disabled-days-of-week="0, 6" data-date3-disabled-dates="2026-01-01,2026-05-01" data-date3-type="text"';
        expect(read(`<input data-date3='{"minuteStep":5}' ${attrs}>`)).toEqual({
            minuteStep: 15,
            autoApply: false,
            min: '2026',
            disabledDaysOfWeek: [0, 6],
            disabledDates: ['2026-01-01', '2026-05-01'],
        });
    });
    it('returns null without data-date3', () => {
        expect(read('<input data-date3-format="YYYY">')).toBeNull();
    });
});
