/**
 * Declarative setup: `<input data-date3>`, now and whenever such inputs appear later (AJAX, Livewire, Turbo).
 *
 * A Livewire morph that keeps the node strips date3's DOM (the display input and the hidden type), so date3 fields need
 * `wire:ignore`, or `wire:ignore.self` on a wrapper.
 */
import { Date3 } from './core/Date3';
import { fromDataset } from './dataset';

const SELECTOR = 'input[data-date3]';
/** Only these are destroyed on removal: nothing would re-create an instance made by date3(). */
const made = new WeakSet<Date3>();

function inputs(root: ParentNode): HTMLInputElement[] {
    const found = Array.from(root.querySelectorAll<HTMLInputElement>(SELECTOR));
    if (root instanceof HTMLInputElement && root.matches(SELECTOR)) found.push(root);
    return found;
}

function init(root: ParentNode): void {
    for (const el of inputs(root)) {
        if (Date3.get(el) || el.closest('template')) continue;
        try {
            made.add(new Date3(el, fromDataset(el)!));
        } catch (err) {
            // One broken field must not stop the others.
            console.error(err);
        }
    }
}

/** Attaches a picker to `[data-date3]` inputs under `root` and keeps watching. Returns a stop function. */
export function autoInit(root: ParentNode = document): () => void {
    init(root);
    const observer = new MutationObserver((records) => {
        for (const { addedNodes, removedNodes } of records) {
            // A node still connected was only moved.
            removedNodes.forEach(
                (n) =>
                    n instanceof Element &&
                    inputs(n).forEach((el) => {
                        const instance = Date3.get(el);
                        if (!el.isConnected && instance && made.has(instance)) instance.destroy();
                    }),
            );
            addedNodes.forEach((n) => n instanceof Element && n.isConnected && init(n));
        }
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
}
