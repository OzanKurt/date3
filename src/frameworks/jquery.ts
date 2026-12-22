/**
 * jQuery plugin. Installs itself on `window.jQuery` when present; otherwise call `install($)`.
 *
 *   $('#due').date3({ mode: 'date' });
 *   $('#due').date3('setDate', new Date());
 *   $('#due').date3('getDate');              // getters: first element's value
 *   $('#due').date3('instance');
 *   $('#due').date3('destroy');
 */
import { Date3 } from '../core/Date3';
import { date3 } from '../date3';
import type { Date3Options } from '../types';

interface JQueryLike {
    fn: object;
}

const GETTERS = ['getDate', 'getRange'] satisfies readonly (keyof Date3)[];
const METHODS = ['setDate', 'setRange', 'open', 'close', 'setOptions', 'destroy'] satisfies readonly (keyof Date3)[];

type Method = (typeof GETTERS)[number] | (typeof METHODS)[number];

export function install($: JQueryLike): void {
    ($.fn as Record<string, unknown>).date3 = function (this: ArrayLike<Element>, arg?: Partial<Date3Options> | string, ...args: unknown[]): unknown {
        const els = Array.from(this);
        if (typeof arg !== 'string') {
            date3(els, arg);
            return this;
        }
        if (arg === 'instance') return els[0] ? Date3.get(els[0]) : undefined;
        const getter = (GETTERS as string[]).includes(arg);
        if (!getter && !(METHODS as string[]).includes(arg)) throw new Error(`date3: unknown method "${arg}".`);
        // After init a selector can match the original and its display, which share one instance.
        const insts = [...new Set(els.map((el) => Date3.get(el)))];
        if (insts.some((d) => !d)) throw new Error(`date3: "${arg}" called on an element without date3; call .date3(options) first.`);
        const call = (d: Date3 | undefined) => (d![arg as Method] as (...a: unknown[]) => unknown).apply(d, args);
        if (getter) return insts[0] && call(insts[0]);
        insts.forEach(call);
        return this;
    };
}

const g = typeof window !== 'undefined' ? (window as unknown as { jQuery?: JQueryLike }) : undefined;
if (g?.jQuery) install(g.jQuery);

export default install;
