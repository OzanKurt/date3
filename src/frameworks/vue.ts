/**
 * Vue 3 adapter: a `<Date3Input>` component with v-model. The `<input>` is created and owned by date3 inside
 * a container Vue renders, so Vue never fights date3 over the DOM.
 *
 *   app.use(date3Plugin)
 *   <Date3Input v-model="due" name="due" :options="{ mode: 'date' }" />
 *
 * v-model carries the stored value (ISO for native-like modes, else `submitFormat` or `format`).
 * Attributes other than class and style go on the `<input>` and are read on mount.
 */
import { defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type App, type PropType } from 'vue';
import { Date3 } from '../core/Date3';
import type { Date3Detail, Date3Options } from '../types';

const keyOf = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (typeof x === 'function' || x instanceof RegExp ? String(x) : x));

export const Date3Input = defineComponent({
    name: 'Date3Input',
    inheritAttrs: false,
    props: {
        modelValue: { type: String, default: undefined },
        options: { type: Object as PropType<Partial<Date3Options>>, default: () => ({}) },
    },
    emits: { 'update:modelValue': (_v: string) => true, change: (_d: Date3Detail) => true },
    setup(props, { emit, attrs, expose }) {
        const box = ref<HTMLSpanElement | null>(null);
        let d: Date3 | null = null;
        let pushing = false;
        // Through the original's value hook, which re-syncs the display; never reported back as a change.
        const write = (v: string | undefined): void => {
            if (!d || v === undefined || v === d.input.value) return;
            pushing = true;
            try {
                d.input.value = v;
            } finally {
                pushing = false;
            }
        };
        onMounted(() => {
            const input = document.createElement('input');
            for (const [k, v] of Object.entries(attrs)) if (k !== 'class' && k !== 'style' && !k.startsWith('on') && v != null) input.setAttribute(k, String(v));
            input.value = props.modelValue ?? '';
            box.value!.appendChild(input);
            d = new Date3(input, props.options);
            d.on('change', (detail) => {
                if (pushing) return;
                emit('update:modelValue', detail.value);
                emit('change', detail);
            });
        });
        watch(() => props.modelValue, write);
        watch(
            () => keyOf(props.options),
            () => d?.setOptions(props.options),
        );
        onBeforeUnmount(() => {
            d?.destroy();
            d?.input.remove();
            d = null;
        });
        expose({ instance: () => d });
        return () => h('span', { ref: box, class: attrs.class, style: attrs.style });
    },
});

export const date3Plugin = {
    install(app: App): void {
        app.component('Date3Input', Date3Input);
    },
};

export default date3Plugin;
