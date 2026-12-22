// Helpers shared by the compat layers: jQuery plugin registration, old value shapes and old events.
import { Date3 } from '../core/Date3';
import { compatMode, dateObject, momentFormat, plainFooter, toDate, type MomentLike } from './dates';

export { compatMode, dateObject, momentFormat, plainFooter, toDate, type MomentLike };

export interface JQueryCollection extends ArrayLike<Element> {
    trigger(event: unknown, args?: unknown[]): unknown;
}

export interface JQueryLike {
    (el: Element): JQueryCollection;
    fn: object;
    Event(type: string, props?: object): unknown;
}

type Handler = (this: JQueryCollection, ...args: unknown[]) => unknown;

const win = () => (typeof window === 'undefined' ? {} : window) as unknown as { jQuery?: JQueryLike };

const plugins = new Map<string, Handler>();
let installed: JQueryLike | undefined;

const add = ($: JQueryLike, name: string, handler: Handler) => (($.fn as Record<string, unknown>)[name] = handler);

/** Adds the registered plugins to a jQuery that is not `window.jQuery`. */
export function install($: JQueryLike): void {
    installed = $;
    plugins.forEach((handler, name) => add($, name, handler));
}

export function registerPlugin(name: string, handler: Handler): void {
    plugins.set(name, handler);
    for (const $ of [win().jQuery, installed]) if ($) add($, name, handler);
}

/**
 * The input that holds the value of a plugin call and the element it is anchored to. A wrapper uses its first input;
 * a target without one (a button) gets an unnamed, invisible proxy input after it, so nothing extra is posted.
 */
export function resolveTarget(target: Element): { input: HTMLInputElement; anchor: HTMLElement; proxy: boolean } {
    const anchor = target as HTMLElement;
    const found = target instanceof HTMLInputElement ? target : target.querySelector('input');
    if (found) return { input: found, anchor, proxy: false };
    const input = document.createElement('input');
    input.className = 'date3__proxy';
    input.tabIndex = -1;
    anchor.after(input);
    // The core does not copy tabindex to the display it creates.
    return { input, anchor, proxy: true };
}

/** Lets a wrapper's add-on buttons, or a button target, open the picker. Returns the remover. */
export function openOnClick(anchor: HTMLElement, inst: Date3): () => void {
    const { input } = inst;
    if (anchor === input) return () => {};
    const click = (e: Event) => {
        const inPopup = e.composedPath().some((n) => (n as Element).classList?.contains('date3__popup'));
        if (!inPopup && !(e.target as Element).closest('input') && Date3.get(input) === inst) inst.open();
    };
    anchor.addEventListener('click', click);
    return () => anchor.removeEventListener('click', click);
}

/** Fires an old plugin's event, bubbling; `args` follow the event in jQuery handlers. */
export function trigger(el: HTMLElement, type: string, extra: Record<string, unknown>, args?: unknown[]): void {
    const $ = installed ?? win().jQuery;
    if ($) {
        // jQuery reads `name.namespace` from a string only; an Event object needs the two apart.
        const [name, ...namespace] = type.split('.');
        const event = $.Event(name!, namespace.length ? { ...extra, namespace: namespace.join('.') } : extra);
        $(el).trigger(event, args);
        return;
    }
    el.dispatchEvent(Object.assign(new CustomEvent(type, { bubbles: true, detail: extra }), extra));
}
