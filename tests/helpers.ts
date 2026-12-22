import $ from 'jquery';

(globalThis as unknown as { $: typeof $ }).$ = $;

/** Appends the markup to the body. Returns its single root when that root has children (a form), else the wrapper. */
export function mount(html: string): HTMLElement {
    const wrap = document.createElement('div');
    wrap.innerHTML = html;
    document.body.append(wrap);
    const only = wrap.children.length === 1 ? (wrap.firstElementChild as HTMLElement) : null;
    return only && only.children.length ? only : wrap;
}

export function typeText(el: HTMLInputElement, text: string): void {
    el.value = text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
}

export function blur(el: HTMLElement): void {
    el.dispatchEvent(new FocusEvent('blur'));
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
}

export function key(el: HTMLElement, key: string, init: KeyboardEventInit = {}): void {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
}
