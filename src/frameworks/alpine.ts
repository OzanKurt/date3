/**
 * Alpine.js plugin: `x-date3` directive.
 *
 *   Alpine.plugin(date3Plugin)
 *   <input x-date3="{ mode: 'date' }" x-model="due">
 *
 * x-model works on the original input: date3 dispatches `input` there on every change, and a model write
 * goes through its value hook, which re-syncs the display. The model holds the stored value.
 */
import { Date3 } from '../core/Date3';
import type { Date3Options } from '../types';

interface AlpineUtils {
    evaluateLater: (expression: string) => (cb: (v: unknown) => void) => void;
    effect: (fn: () => void) => void;
    cleanup: (fn: () => void) => void;
}
interface AlpineLike {
    directive(name: string, cb: (el: Element, d: { expression: string }, u: AlpineUtils) => void): void;
}

export const date3Plugin = (Alpine: AlpineLike): void => {
    Alpine.directive('date3', (el, { expression }, { evaluateLater, effect, cleanup }) => {
        if (!(el instanceof HTMLInputElement)) return;
        const opts = evaluateLater(expression || '{}');
        let inst: Date3 | null = null;
        effect(() =>
            opts((o) => {
                const options = (o ?? {}) as Partial<Date3Options>;
                if (inst) inst.setOptions(options);
                else inst = new Date3(el, options);
            }),
        );
        cleanup(() => inst?.destroy());
    });
};

export default date3Plugin;
