import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createApp, h, nextTick, ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { Date3 } from '../src';
import { Date3Input } from '../src/frameworks/react';
import { Date3Input as VueDate3Input } from '../src/frameworks/vue';
import { date3 } from '../src/frameworks/svelte';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
    document.body.innerHTML = '';
});

function renderReact(el: ReactElement) {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    act(() => root.render(el));
    return { container, rerender: (next: ReactElement) => act(() => root.render(next)), unmount: () => act(() => root.unmount()) };
}

describe('react', () => {
    it('React adapter reports changes and updates from props', async () => {
        const onChange = vi.fn();
        const { container, rerender, unmount } = renderReact(<Date3Input name="d" value="02.01.2026" onChange={onChange} />);
        const inst = Date3.get(container.querySelector('input[name="d"]')!)!;
        expect(inst.getDate()?.getDate()).toBe(2);
        inst.setDate(new Date(2026, 0, 3));
        expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ value: '03.01.2026' }));
        rerender(<Date3Input name="d" value="05.01.2026" onChange={onChange} />);
        expect(inst.getDate()?.getDate()).toBe(5);
        // Pushing a value in never echoes back as a change.
        expect(onChange).toHaveBeenCalledTimes(1);
        rerender(<Date3Input name="d" value="05.01.2026" onChange={onChange} options={{ format: 'YYYY-MM-DD' }} />);
        expect(Date3.get(container.querySelector('input[name="d"]')!)).toBe(inst);
        expect(inst.display!.value).toBe('2026-01-05');
        const input = inst.input;
        unmount();
        expect(Date3.get(input)).toBeUndefined();
        expect(container.querySelector('input')).toBeNull();
    });
});

describe('vue', () => {
    it('Vue v-model round-trips', async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const model = ref('02.01.2026');
        const app = createApp({
            setup: () => () => h(VueDate3Input, { name: 'v', modelValue: model.value, 'onUpdate:modelValue': (v: string) => (model.value = v) }),
        });
        app.mount(host);
        await nextTick();
        const inst = Date3.get(host.querySelector('input[name="v"]')!)!;
        expect(inst.display!.value).toBe('02.01.2026');
        inst.setDate(new Date(2026, 0, 3));
        expect(model.value).toBe('03.01.2026');
        model.value = '07.01.2026';
        await nextTick();
        expect(inst.display!.value).toBe('07.01.2026');
        const input = inst.input;
        app.unmount();
        expect(Date3.get(input)).toBeUndefined();
    });
});

describe('svelte action', () => {
    it('Svelte action creates, updates and destroys', () => {
        const el = document.createElement('input');
        el.name = 's';
        document.body.append(el);
        const onChange = vi.fn();
        const action = date3(el, { value: '02.01.2026', onChange });
        const inst = Date3.get(el)!;
        expect(inst.display!.value).toBe('02.01.2026');
        // The stored value follows the new format.
        action.update({ format: 'YYYY-MM-DD', value: '2026-01-02', onChange });
        expect(Date3.get(el)).toBe(inst);
        expect(inst.display!.value).toBe('2026-01-02');
        inst.setDate(new Date(2026, 0, 3));
        expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ value: '2026-01-03' }));
        action.destroy();
        expect(Date3.get(el)).toBeUndefined();
    });
});
