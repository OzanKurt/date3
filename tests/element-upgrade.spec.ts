import { expect, it } from 'vitest';
import { mount } from './helpers';

it('keeps a value set before <date3-input> is defined', async () => {
    const root = mount('<date3-input value="01.01.2026"></date3-input><date3-input></date3-input>');
    const [withAttr, bare] = Array.from(root.querySelectorAll('date3-input')) as (HTMLElement & { value: string })[];
    withAttr!.value = '02.02.2026';
    bare!.value = '03.03.2026';
    await import('../src/element');
    for (const [el, value] of [[withAttr!, '02.02.2026'], [bare!, '03.03.2026']] as const) {
        expect(Object.keys(el)).not.toContain('value');
        expect(el.value).toBe(value);
        expect(el.querySelector<HTMLInputElement>('.date3__display')!.value).toBe(value);
    }
});
