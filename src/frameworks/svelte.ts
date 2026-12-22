/**
 * Svelte action (Svelte 3, 4 and 5); plain function, no compiler needed.
 *
 *   <input name="due" use:date3={{ mode: 'date', value: due, onChange: (d) => (due = d.value) }} />
 *
 * `value` is the stored value (ISO for native-like modes, else `submitFormat` or `format`); setting it never echoes back.
 */
import { Date3 } from '../core/Date3';
import type { Date3Detail, Date3Options } from '../types';

export interface Date3ActionParams extends Partial<Date3Options> {
    /** Controlled stored value. */
    value?: string;
    onChange?: (detail: Date3Detail) => void;
    onReady?: (instance: Date3) => void;
}

export function date3(node: HTMLInputElement, params: Date3ActionParams = {}): { update(p: Date3ActionParams): void; destroy(): void } {
    const split = (p: Date3ActionParams): Partial<Date3Options> => {
        const { value: _v, onChange: _c, onReady: _r, ...opts } = p;
        return opts;
    };
    const keyOf = (p: Date3ActionParams): string => JSON.stringify(split(p), (_k, x: unknown) => (typeof x === 'function' || x instanceof RegExp ? String(x) : x));
    let current = params;
    let key = keyOf(params);
    let pushing = false;
    if (params.value !== undefined) node.value = params.value;
    const d = new Date3(node, split(params));
    // Through the original's value hook, which re-syncs the display.
    const push = (p: Date3ActionParams): void => {
        if (p.value === undefined || p.value === d.input.value) return;
        pushing = true;
        try {
            d.input.value = p.value;
        } finally {
            pushing = false;
        }
    };
    d.on('change', (detail) => pushing || current.onChange?.(detail));
    params.onReady?.(d);
    return {
        update(p) {
            current = p;
            const k = keyOf(p);
            if (k !== key) {
                key = k;
                d.setOptions(split(p));
            }
            push(p);
        },
        destroy: () => d.destroy(),
    };
}

export default date3;
