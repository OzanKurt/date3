import { Date3 } from './core/Date3';
import type { Date3Options } from './types';

/** Attaches a picker to every matching input: one match returns the instance, any other count an array. */
export function date3(target: string | Element | ArrayLike<Element>, options: Partial<Date3Options> = {}): Date3 | Date3[] {
    const els = typeof target === 'string' ? document.querySelectorAll(target) : target instanceof Element ? [target] : target;
    // After init a selector can match both the original and its display; each field is built once.
    const inputs = new Set(
        Array.from(els)
            .filter((el): el is HTMLInputElement => el instanceof HTMLInputElement)
            .map((el) => Date3.get(el)?.input ?? el),
    );
    const made = Array.from(inputs, (el) => new Date3(el, options));
    return made.length === 1 ? made[0]! : made;
}
