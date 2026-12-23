/**
 * `<date3-input>` custom element: date3 for any HTML. Importing this module registers the element.
 *
 *   <date3-input name="starts_at" mode="datetime" value="02.01.2026 09:00"></date3-input>
 *
 * A real `<input>` is rendered inside (light DOM), so forms submit it and its `input`/`change` events bubble out.
 * The element's `value` is the stored value. With Livewire, add `wire:ignore` so morphing keeps the rendered input.
 */
import { Date3, DEFAULTS } from './core/Date3';
import type { Date3Options } from './types';

const OPTIONS = ['mode', 'format', 'submit-format', 'min', 'max', 'locale', 'time-ui'] as const;
const PASSTHROUGH = ['name', 'required', 'disabled', 'placeholder'] as const;
const camel = (s: string): string => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

// Importing on the server (SSR) must not throw; the element only registers in a browser.
const Base = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

export class Date3Element extends Base {
    static observedAttributes = ['value', ...OPTIONS, ...PASSTHROUGH];

    date3: Date3 | null = null;
    private field: HTMLInputElement | null = null;
    /** Value to apply while there is no instance. */
    private pending: string | null = null;

    get value(): string {
        return this.date3 ? this.date3.input.value : (this.pending ?? this.getAttribute('value') ?? '');
    }
    set value(v: string) {
        if (!this.date3) this.pending = v ?? '';
        // x-model writes the value back after every event: an unchanged one must not rewrite a half-typed correction.
        else if ((v ?? '') !== this.date3.input.value) this.date3.input.value = v ?? '';
    }

    connectedCallback(): void {
        // A value set before the element was defined shadows the accessor; hand it to the setter.
        if (Object.prototype.hasOwnProperty.call(this, 'value')) {
            const early = (this as { value: string }).value;
            delete (this as { value?: string }).value;
            this.value = early;
        }
        if (this.date3) return;
        let input = this.field;
        if (!input) {
            input = this.field = document.createElement('input');
            input.type = 'text';
            // The id moves to the inner input so <label for> keeps working.
            if (this.id) {
                input.id = this.id;
                this.removeAttribute('id');
            }
        }
        for (const a of PASSTHROUGH) this.pass(input, a);
        // Also drops the dead inputs a cloned element carries, which would post the name twice.
        this.replaceChildren(input);
        // The value attribute is what a form reset returns to.
        input.defaultValue = this.getAttribute('value') ?? '';
        // Written only when it differs: a needless write marks the value dirty, which jsdom's FormData never forgets.
        if (this.pending !== null && this.pending !== input.value) input.value = this.pending;
        this.pending = null;
        const options: Record<string, string> = {};
        for (const a of OPTIONS) {
            const v = this.getAttribute(a);
            if (v !== null) options[camel(a)] = v;
        }
        this.date3 = new Date3(input, options as Partial<Date3Options>);
        // The display's text is not the value: only the inner input's events may leave the element.
        for (const type of ['input', 'change']) this.date3.display?.addEventListener(type, (e) => e.stopPropagation());
    }

    disconnectedCallback(): void {
        // Deferred: a move within the DOM (morphing, sorting) reconnects right away.
        queueMicrotask(() => {
            if (this.isConnected || !this.date3) return;
            this.pending = this.date3.input.value;
            this.date3.destroy();
            this.date3 = null;
        });
    }

    attributeChangedCallback(name: string, _old: string | null, v: string | null): void {
        if (name === 'value') {
            // While an early property shadows the accessor it wins over the attribute.
            if (!Object.prototype.hasOwnProperty.call(this, 'value')) this.value = v ?? '';
        } else if (!this.date3) return;
        else if ((PASSTHROUGH as readonly string[]).includes(name)) {
            this.pass(this.date3.input, name);
            // date3 mirrors disabled and required to the display itself, but not the placeholder.
            if (name === 'placeholder' && this.date3.display) this.date3.display.placeholder = v ?? '';
        } else this.date3.setOptions({ [camel(name)]: v ?? DEFAULTS[camel(name) as keyof Date3Options] });
    }

    private pass(input: HTMLInputElement, name: string): void {
        const v = this.getAttribute(name);
        if (v === null) input.removeAttribute(name);
        else input.setAttribute(name, v);
    }
}

if (typeof customElements !== 'undefined' && !customElements.get('date3-input')) customElements.define('date3-input', Date3Element);

declare global {
    interface HTMLElementTagNameMap {
        'date3-input': Date3Element;
    }
}

export default Date3Element;
