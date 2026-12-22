const ids = new WeakMap<object, number>();
let next = 0;

/**
 * Options compared by content, so an inline object does not call setOptions on every render, but functions by
 * identity: a new `disabledDates` closure with the same source must still reach the instance.
 */
export const keyOf = (v: unknown): string =>
    JSON.stringify(v ?? {}, (_k, x: unknown) => {
        if (typeof x === 'function') {
            if (!ids.has(x)) ids.set(x, ++next);
            return `fn#${ids.get(x)}`;
        }
        return x instanceof RegExp ? String(x) : x;
    });
