import { ISO, formatDate, hasSeconds, parseDate } from './format';
import { compareDay, sameDay, startOfDay } from './calendar';
import { messages, type Messages } from '../i18n';
import type { Date3Detail, Date3Event, Date3Options, PopupView } from '../types';
import { createPopup } from '../render/popup';

export const DEFAULTS: Date3Options = {
    mode: 'date',
    native: 'auto',
    minuteStep: 1,
    timeUi: 'digital',
    separator: ' - ',
    autoApply: true,
    appendTo: 'body',
};

const FORMATS = { date: 'DD.MM.YYYY', time: 'HH:mm', datetime: 'DD.MM.YYYY HH:mm' } as const;
const NATIVE: Record<string, string> = { date: ISO.date, time: ISO.time, 'datetime-local': ISO.datetime };
const NATIVE_MODE: Record<string, Date3Options['mode']> = { time: 'time', 'datetime-local': 'datetime' };

const instances = new WeakMap<Element, Date3>();
/** Numbers label ids for originals without an id. */
let seq = 0;

const valid = (d: Date | null): Date | null => (d && !Number.isNaN(d.getTime()) ? new Date(d) : null);
const seconds = (d: Date) => d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();

export class Date3 {
    static get(el: Element): Date3 | undefined {
        return instances.get(el);
    }

    readonly input: HTMLInputElement;
    readonly display: HTMLInputElement | null = null;
    readonly options: Date3Options;

    protected openCleanups: (() => void)[] = [];
    protected view: PopupView | null = null;
    protected isOpen = false;

    private cleanups: (() => void)[] = [];
    private handlers = new Map<Date3Event, Set<(detail: Date3Detail) => void>>();
    private start: Date | null = null;
    private end: Date | null = null;
    private writing = false;
    /** Set while close returns focus to the display, so that focus does not reopen the popup. */
    private refocusing = false;
    /** Display text last rendered or processed, so a blur after Enter does not parse twice. */
    private shown = '';
    /** ISO format of the native type the input had, or undefined for a text input. */
    private nativeIso: string | undefined;
    /** Text that failed to parse or validate (typed or from outside) and its message; kept until a real value replaces it. */
    private pending: { text: string; error: string; typed: boolean } | null = null;
    /** Constraints parsed once per options change, since the calendar checks every visible day. */
    private min: Date | null = null;
    private max: Date | null = null;
    private disabledDates: Date[] | ((d: Date) => boolean) | undefined;
    /** Range picked in the open popup and not committed yet: the first end while picking, both while waiting for Apply. */
    private draft: [Date, Date | null] | null = null;

    constructor(input: HTMLInputElement, options: Partial<Date3Options> = {}) {
        // The display copies the classes, so a second init may be handed the display.
        const previous = Date3.get(input);
        if (previous) {
            input = previous.input;
            previous.destroy();
        }
        // A copy (cloneNode, repeater, Turbo snapshot) carries date3's DOM but no instance: undo it before mounting.
        const copied = input.dataset.date3Type;
        if (copied !== undefined) {
            input.type = copied;
            input.removeAttribute('hidden');
            input.removeAttribute('aria-hidden');
            delete input.dataset.date3Type;
            const stale = input.nextElementSibling;
            // A registered display belongs to a live field the copy was inserted next to.
            if (stale?.classList.contains('date3__display') && !instances.has(stale)) stale.remove();
        }
        instances.set(input, this);
        this.input = input;
        this.options = { ...DEFAULTS, ...options };
        if (!options.mode) this.options.mode = NATIVE_MODE[input.type] ?? 'date';
        const type = input.getAttribute('type');
        this.nativeIso = NATIVE[input.type];
        // The native limits are ISO; mount() hides the input, so the browser no longer applies them.
        if (this.nativeIso) for (const k of ['min', 'max'] as const) this.options[k] ??= input.getAttribute(k) || undefined;

        const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
        const leaveNative = this.nativeIso && (this.options.native === 'never' || (this.options.native === 'auto' && coarse));
        // Server defaults, read before mount() turns the original into a hidden input whose value is its value attribute.
        const defaults = [input, this.endInput].filter((x): x is HTMLInputElement => !!x).map((el) => [el, el.defaultValue] as const);
        if (!leaveNative) {
            this.display = this.mount(type);
            instances.set(this.display, this);
        }

        const sync = () => this.writing || this.sync(false);
        for (const target of [input, this.endInput]) {
            if (!target) continue;
            this.listen(target, 'input', sync);
            this.listen(target, 'change', sync);
            // Page code such as jQuery's `.val(x)` writes the value without an event; treat it as a write followed by `input`.
            // Another library may have hooked this element already: chain to it, and hand it back on destroy.
            const own = Object.getOwnPropertyDescriptor(target, 'value');
            const { get, set } = own?.set ? own : Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
            Object.defineProperty(target, 'value', {
                configurable: true,
                enumerable: true,
                get() {
                    return get!.call(this);
                },
                set(v: string) {
                    set!.call(this, v);
                    sync();
                },
            });
            this.cleanups.push(() => {
                if (own) Object.defineProperty(target, 'value', own);
                else delete (target as { value?: string }).value;
            });
        }
        // Hidden inputs reset to their value attribute, which date3's writes replaced, so put the server defaults back.
        this.listen(document, 'reset', (e) => {
            if (e.target !== input.form) return;
            // After the browser's own reset, which also lets a listener cancel it.
            setTimeout(() => {
                if (e.defaultPrevented || instances.get(input) !== this) return;
                this.writing = true;
                try {
                    if (this.display) defaults.forEach(([el, v]) => (el.value = v));
                } finally {
                    this.writing = false;
                }
                this.sync(false);
            });
        });
        // Runs after mount()'s cleanup has restored the original type.
        this.cleanups.push(() => defaults.forEach(([el, v]) => {
            const value = el.value;
            el.defaultValue = v;
            el.value = value;
        }));
        this.parseConstraints();
        this.sync(true);
    }

    getDate(): Date | null {
        return valid(this.start);
    }

    setDate(v: Date | string | null, opts: { silent?: boolean } = {}): void {
        this.commit(this.toDate(v), this.isRange ? this.end : null, !!opts.silent);
    }

    /** Reads a Date, or a string in submitFormat, format or ISO, without writing anything; null when it does not parse. */
    parse(v: Date | string | null): Date | null {
        return this.toDate(v);
    }

    getRange(): [Date | null, Date | null] {
        return [valid(this.start), valid(this.end)];
    }

    setRange(start: Date | string | null, end: Date | string | null, opts: { silent?: boolean } = {}): void {
        this.commit(this.toDate(start), this.toDate(end), !!opts.silent);
    }

    open(): void {
        this.show(true);
    }

    close(): void {
        if (!this.isOpen) return;
        this.isOpen = false;
        // Closing without Apply keeps the committed range.
        this.draft = null;
        this.openCleanups.splice(0).forEach((fn) => fn());
        this.view?.destroy();
        this.view = null;
        this.emit('close', this.detail());
    }

    setOptions(p: Partial<Date3Options>): void {
        // A pick under way survives a re-render that passes new options (an inline closure), unless the mode changes its shape.
        let draft = p.mode === undefined || p.mode === this.options.mode ? this.draft : null;
        Object.assign(this.options, p);
        this.parseConstraints();
        // ...and only while the new constraints still allow it (a half range is checked by its anchor).
        if (draft && this.check(draft[0], draft[1])) draft = null;
        // Pending text is not a value: rewriting would replace the server value or the typed text with the last valid one.
        // New formats, locale or constraints may now accept it; a failure again leaves both inputs alone.
        // Quiet: only a typed value that now becomes valid is announced.
        if (this.pending) {
            if (this.pending.typed) this.typed(this.pending.text, true);
            else this.sync(true);
        } else {
            // Rewrites the stored value when a format changed; never announces it as a user change.
            this.commit(this.start, this.end, true);
        }
        this.draft = draft;
        // New constraints, locale or week start change what the open popup shows.
        const focused = !!this.view?.root.contains(document.activeElement);
        this.view?.render();
        if (focused) this.view?.focusActive();
    }

    on(event: Date3Event, fn: (detail: Date3Detail) => void): () => void {
        const set = this.handlers.get(event) ?? new Set();
        this.handlers.set(event, set.add(fn));
        return () => set.delete(fn);
    }

    /** @internal Commits a day picked in the popup through the same path as setDate; null clears. */
    pick(d: Date | null): void {
        if (d && this.isDisabled(d)) return;
        if (d && this.isRange) return this.pickEnd(d);
        const v = d && this.withTime(d, this.selection[0] ?? this.blank(d));
        if (v && this.waits) this.draft = [v, null];
        else this.commit(v, null, false);
        this.emit('select', v && this.waits ? { ...this.detail(), date: new Date(v) } : this.detail());
        if (!v) return this.dismiss(true);
        if (this.options.mode === 'date' && this.options.autoApply) return this.done();
        this.view?.render();
        this.view?.focusActive();
    }

    /**
     * @internal Sets the time of day of one end (0 start, 1 end) of what the popup shows; day also takes t's date.
     * Commits like a pick, or drafts while a pick waits for Apply; close then applies and closes.
     */
    pickTime(t: Date, end: 0 | 1 = 0, close = false, day = false): void {
        // The end has no day while the first end of a range pick waits for the second.
        if (end && this.anchor) return;
        const next = this.selection;
        // A time has no day: a fixed one without a DST change keeps 02:30 from becoming 03:30 on a spring-forward day.
        const v = this.kind === 'time' ? new Date(2000, 0, 1) : new Date(day ? t : (next[end] ?? next[0] ?? this.blank()));
        v.setHours(t.getHours(), this.stepped(new Date(t)).getMinutes(), hasSeconds(this.format) ? t.getSeconds() : 0, 0);
        next[end] = v;
        const [a, b] = [next[0] ?? v, this.isRange ? next[1] : null];
        if (this.waits || this.anchor) this.draft = [a, b];
        else this.commit(a, b, false);
        this.emit('select', { ...this.detail(), date: new Date(a), range: this.isRange ? [new Date(a), b && new Date(b)] : null });
        if (close) return this.waits ? this.apply() : this.done();
        this.view?.render();
    }

    /**
     * @internal Where a pick starts when the value is empty: min's time on its day (any day for a time), moved to the
     * first enabled hour, minutes rounded up to minuteStep. A time sits on 2000-01-01 (see pickTime).
     */
    blank(day = this.kind === 'time' ? new Date(2000, 0, 1) : startOfDay(new Date())): Date {
        const d = new Date(day);
        const { min } = this;
        const step = this.options.minuteStep;
        if (min && (this.kind === 'time' || sameDay(min, d))) d.setHours(min.getHours(), Math.ceil(min.getMinutes() / step) * step, 0, 0);
        const hours = [...(this.options.enabledHours ?? [])].sort((a, b) => a - b);
        if (hours.length && !hours.includes(d.getHours())) d.setHours(hours.find((h) => h > d.getHours()) ?? hours[0]!, 0, 0, 0);
        return d;
    }

    /** @internal Commits the pick waiting for Apply, then closes. */
    apply(): void {
        const draft = this.draft;
        if (draft && (draft[1] || !this.isRange)) this.commit(draft[0], draft[1], false);
        this.done();
    }

    /** @internal Commits a preset from options.ranges, then closes. */
    preset(label: string): void {
        const r = this.options.ranges?.[label];
        if (!r) return;
        this.commit(this.toDate(r[0]), this.toDate(r[1]), false);
        this.done(label);
    }

    /** @internal Presets from options.ranges with their ends parsed. */
    presets(): [string, Date | null, Date | null][] {
        return Object.entries(this.options.ranges ?? {}).map(([label, [a, b]]) => [label, this.toDate(a), this.toDate(b)]);
    }

    /** @internal What the popup marks as selected: the draft while picking a range, else the committed value. */
    get selection(): [Date | null, Date | null] {
        return this.draft ? [this.draft[0], this.draft[1]] : this.isRange ? this.getRange() : [this.getDate(), null];
    }

    /** @internal First end of a range pick that waits for the second. */
    get anchor(): Date | null {
        return this.isRange && this.draft && !this.draft[1] ? this.draft[0] : null;
    }

    /** @internal Picks wait for Apply: autoApply is off and the value is more than one click (a date picks at once). */
    get waits(): boolean {
        return !this.options.autoApply && this.options.mode !== 'date';
    }

    /** @internal Closes the popup; refocus returns focus to the display without reopening it. */
    dismiss(refocus: boolean): void {
        this.close();
        if (!refocus || !this.display) return;
        this.refocusing = true;
        try {
            this.display.focus();
        } finally {
            this.refocusing = false;
        }
    }

    /** @internal Adds a listener that close() removes. */
    onOpen(target: EventTarget, type: string, fn: (e: Event) => void, opts: boolean | AddEventListenerOptions = false): void {
        target.addEventListener(type, fn, opts);
        this.openCleanups.push(() => target.removeEventListener(type, fn, opts));
    }

    /** @internal Runs fn on close, for listeners added without onOpen (jQuery events). */
    onOpenCleanup(fn: () => void): void {
        this.openCleanups.push(fn);
    }

    /** @internal True when no moment from a to b lies between min and max. */
    outside(a: Date, b: Date): boolean {
        const { min, max } = this;
        return (!!min && this.compare(b, min) < 0) || (!!max && this.compare(a, max) > 0);
    }

    /** True when a day cannot be picked: outside min/max, a disabled weekday or a disabled date. */
    isDisabled(d: Date): boolean {
        if (this.kind !== 'time') {
            const { min, max } = this;
            if ((min && compareDay(d, min) < 0) || (max && compareDay(d, max) > 0)) return true;
        }
        return this.blocked(d);
    }

    destroy(): void {
        this.close();
        this.cleanups.splice(0).forEach((fn) => fn());
        this.handlers.clear();
        for (const el of [this.input, this.display]) if (el && instances.get(el) === this) instances.delete(el);
    }

    protected listen<K extends keyof HTMLElementEventMap>(target: EventTarget, type: K | string, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions): () => void {
        const handler = fn as EventListener;
        target.addEventListener(type, handler, opts);
        const off = () => target.removeEventListener(type, handler, opts);
        this.cleanups.push(off);
        return off;
    }

    protected emit(name: Date3Event, detail: Date3Detail): void {
        this.handlers.get(name)?.forEach((fn) => fn(detail));
        this.input.dispatchEvent(new CustomEvent(`date3:${name}`, { bubbles: true, detail }));
    }

    private get kind(): 'date' | 'time' | 'datetime' {
        const mode = this.options.mode;
        return mode === 'range' ? 'date' : mode === 'datetime-range' ? 'datetime' : mode;
    }

    /** @internal */
    get isRange(): boolean {
        return this.options.mode === 'range' || this.options.mode === 'datetime-range';
    }

    /** @internal */
    get format(): string {
        return this.options.format ?? FORMATS[this.kind];
    }

    private get storeFormat(): string {
        return this.options.submitFormat ?? this.nativeIso ?? this.format;
    }

    /** @internal */
    get locale(): string {
        return this.options.locale ?? (document.documentElement.lang || navigator.language || 'en');
    }

    /** @internal */
    get messages(): Messages {
        return { ...messages(this.locale), ...this.options.messages };
    }

    private get endInput(): HTMLInputElement | null {
        const e = this.options.endInput;
        return typeof e === 'string' ? document.querySelector<HTMLInputElement>(e) : (e ?? null);
    }

    /** Opens the popup; focusGrid moves focus into the calendar, otherwise it stays in the display. */
    private show(focusGrid: boolean): void {
        if (this.isOpen) {
            if (focusGrid) this.view?.focusActive();
            return;
        }
        // A read-only field must not be changed by a pick.
        if (this.display?.disabled || this.display?.readOnly) return;
        this.isOpen = true;
        if (this.display) this.view = createPopup(this);
        this.emit('open', this.detail());
        if (focusGrid) this.view?.focusActive();
    }

    private mount(type: string | null): HTMLInputElement {
        const input = this.input;
        const display = document.createElement('input');
        display.type = 'text';
        display.className = `date3__display ${input.className}`.trim();
        display.autocomplete = 'off';
        display.setAttribute('aria-haspopup', 'dialog');
        display.setAttribute('aria-expanded', 'false');
        if (input.placeholder) display.placeholder = input.placeholder;
        if (this.options.mode === 'time' && this.options.timeUi === 'dial') display.inputMode = 'none';
        const mirror = () => {
            display.disabled = input.disabled;
            display.readOnly = input.readOnly;
            display.required = input.required;
        };
        mirror();

        // The id stays on the original, where labels, scripts and validation look; its labels focus the display.
        const id = input.id;
        const hidden = input.hidden;
        const ariaHidden = input.getAttribute('aria-hidden');
        if (id) display.id = `${id}__display`;
        // Read before the type becomes hidden, which has no labels.
        const labels = Array.from(input.labels ?? []);
        const labelIds: HTMLLabelElement[] = [];
        const base = id || `date3-${++seq}`;
        labels.forEach((label, i) => {
            if (!label.id) {
                label.id = `${base}__label${i ? i + 1 : ''}`;
                labelIds.push(label);
            }
            this.listen(label, 'click', (e: MouseEvent) => e.target !== display && display.focus());
        });
        if (labels.length) display.setAttribute('aria-labelledby', labels.map((l) => l.id).join(' '));
        input.dataset.date3Type = type ?? 'text';
        // A hidden type keeps any stored format (a native date input would drop non-ISO values) and is barred from
        // constraint validation, so the browser never blocks submission on a control it cannot show a bubble for.
        input.type = 'hidden';
        input.hidden = true;
        input.setAttribute('aria-hidden', 'true');
        input.after(display);

        const observer = new MutationObserver(() => {
            mirror();
            this.setValidity(this.validity());
        });
        observer.observe(input, { attributes: true, attributeFilter: ['disabled', 'readonly', 'required'] });

        this.listen(display, 'blur', () => display.value !== this.shown && this.typed());
        this.listen(display, 'keydown', (e: KeyboardEvent) => {
            if (e.key === 'Enter') this.typed();
            else if (e.key === 'ArrowDown' && e.altKey) {
                e.preventDefault();
                this.show(true);
            } else if (e.key === 'Escape' && this.isOpen) {
                // Handled here: an enclosing modal must not close too.
                e.stopPropagation();
                this.close();
            }
        });
        this.listen(display, 'focus', () => this.refocusing || this.show(false));
        this.listen(display, 'click', () => this.show(false));

        this.cleanups.push(() => {
            observer.disconnect();
            display.remove();
            if (type === null) input.removeAttribute('type');
            else input.setAttribute('type', type);
            delete input.dataset.date3Type;
            input.hidden = hidden;
            if (ariaHidden === null) input.removeAttribute('aria-hidden');
            else input.setAttribute('aria-hidden', ariaHidden);
            labelIds.forEach((l) => l.removeAttribute('id'));
        });
        return display;
    }

    /** First pick starts a draft; the second orders both ends and commits, or waits for Apply. */
    private pickEnd(d: Date): void {
        const anchor = this.anchor;
        if (!anchor) {
            // The first end carries the start time, which the time row may change before the second pick.
            this.draft = [this.withTime(d, this.start ?? this.blank(d)), null];
            this.emit('select', { ...this.detail(), date: new Date(d), range: [new Date(d), null] });
        } else {
            const [a, b] = compareDay(d, anchor) < 0 ? [d, anchor] : [anchor, d];
            const range: [Date, Date] = [this.withTime(a, anchor), this.withTime(b, this.end ?? this.blank(b))];
            if (!this.waits) {
                this.commit(range[0], range[1], false);
                // A datetime range stays open for its times.
                if (this.kind === 'date') return this.done();
            } else this.draft = range;
        }
        this.view?.render();
        this.view?.focusActive();
    }

    /** Closes after the user applied a value in the popup. */
    private done(preset?: string): void {
        this.dismiss(true);
        this.options.onApply?.(preset);
    }

    /** A copy of the day that keeps the time of day already chosen. */
    private withTime(d: Date, from: Date | null): Date {
        const v = new Date(d);
        if (from && this.kind !== 'date') v.setHours(from.getHours(), from.getMinutes(), from.getSeconds(), 0);
        return v;
    }

    /** Strings parse with submitFormat, then format, then ISO (also with a space for the T). Invalid input becomes null. */
    private toDate(v: Date | string | null | undefined): Date | null {
        if (v instanceof Date) return valid(v);
        if (!v) return null;
        // Native inputs and Laravel TIME columns may carry seconds and fractions; they are read, never written back.
        const text = v.replace(/(:\d{2})\.\d+$/, '$1');
        // Date-only fallbacks would turn "10:30" in a date field into 01.01.2000; a time field skips date-only ones.
        const only = this.kind === 'time' ? [ISO.time, `${ISO.time}:ss`] : [ISO.date];
        const dt = ['T', ' '].flatMap((sep) => [ISO.datetime.replace('T', sep), `${ISO.datetime.replace('T', sep)}:ss`]);
        const formats = [this.options.submitFormat, this.format, ...dt, ...only];
        for (const f of formats) {
            const d = f ? parseDate(text, f, this.locale) : null;
            if (d) return d;
        }
        return null;
    }

    /** Rounds the minutes down to minuteStep. */
    private stepped(d: Date): Date {
        d.setMinutes(d.getMinutes() - (d.getMinutes() % this.options.minuteStep));
        return d;
    }

    private text(d: Date | null, format: string): string {
        return d ? formatDate(d, format, this.locale) : '';
    }

    private joined(format: string): string {
        if (!this.isRange) return this.text(this.start, format);
        return this.start || this.end ? this.text(this.start, format) + this.options.separator + this.text(this.end, format) : '';
    }

    private values(): string {
        return `${this.input.value}\n${this.endInput?.value ?? ''}`;
    }

    private detail(text?: string): Date3Detail {
        const detail: Date3Detail = { date: this.getDate(), range: this.isRange ? this.getRange() : null, value: this.input.value };
        if (text !== undefined) detail.text = text;
        return detail;
    }

    /** Writes both inputs from the given dates, then validates and announces a real change. */
    private commit(start: Date | null, end: Date | null, silent: boolean): void {
        this.pending = null;
        // A value set while a range pick is under way replaces that pick.
        this.draft = null;
        this.start = start;
        this.end = end;
        const before = this.values();
        const endInput = this.isRange ? this.endInput : null;
        // The value hook must not read back a half-written range.
        this.writing = true;
        try {
            if (this.options.manual) {
                // The page writes the value itself.
            } else if (endInput) {
                this.input.value = this.text(start, this.storeFormat);
                endInput.value = this.text(end, this.storeFormat);
            } else {
                this.input.value = this.joined(this.storeFormat);
            }
        } finally {
            this.writing = false;
        }
        const changed = this.values() !== before;
        if (changed) {
            // Frameworks bound to the original input (x-model, wire:model) listen for these.
            this.writing = true;
            try {
                for (const target of [this.input, endInput]) {
                    target?.dispatchEvent(new Event('input', { bubbles: true }));
                    target?.dispatchEvent(new Event('change', { bubbles: true }));
                }
            } finally {
                this.writing = false;
            }
        }
        this.render();
        this.setValidity(this.validity());
        if (changed && !silent) this.emit('change', this.detail());
    }

    /** Reads the original input(s) after an external write. */
    private sync(silent: boolean): void {
        const before = `${this.start?.getTime()}|${this.end?.getTime()}`;
        const raw = this.input.value;
        const endInput = this.isRange ? this.endInput : null;
        let parts = [raw];
        if (endInput) parts = [raw, endInput.value];
        else if (this.isRange && raw) parts = raw.split(this.options.separator);
        const dates = parts.map((p) => this.toDate(p.trim()));
        const failed = parts.some((p, i) => p.trim() && !dates[i]) || (this.isRange && !endInput && !!raw && parts.length !== 2);
        this.start = failed ? null : (dates[0] ?? null);
        this.end = failed || !this.isRange ? null : (dates[1] ?? null);
        this.pending = failed && !this.options.manual ? { text: raw, error: this.messages.invalid, typed: false } : null;
        this.render(failed ? raw : undefined);
        this.setValidity(this.validity());
        if (!silent && `${this.start?.getTime()}|${this.end?.getTime()}` !== before) this.emit('change', this.detail());
    }

    private render(text = this.options.manual ? this.input.value : this.joined(this.format)): void {
        if (!this.display) return;
        this.display.value = text;
        this.shown = text;
    }

    /** Parses what the user typed on blur or Enter; a failure keeps the text. */
    private typed(raw = this.display!.value, quiet = false): void {
        // The page owns the value: hand it the typed text as a native field would.
        if (this.options.manual) {
            this.input.value = raw;
            for (const type of ['input', 'change']) this.input.dispatchEvent(new Event(type, { bubbles: true }));
            return;
        }
        const text = raw.trim();
        // A quiet re-check must not mark a half-typed correction in the display as already processed.
        if (!quiet) this.shown = raw;
        if (!text) return this.commit(null, null, false);
        const parts = this.isRange ? text.split(this.options.separator) : [text];
        const dates = parts.map((p) => this.toDate(p.trim())).map((d) => d && this.stepped(d));
        let error = '';
        if (dates.some((d) => !d) || (this.isRange && parts.length !== 2)) error = this.messages.invalid;
        else error = this.check(dates[0]!, dates[1] ?? null);
        if (error) {
            this.pending = { text: raw, error, typed: true };
            this.setValidity(error);
            if (!quiet) this.emit('invalid', this.detail(raw));
            return;
        }
        this.commit(dates[0]!, dates[1] ?? null, false);
    }

    private validity(): string {
        if (this.options.manual) return this.input.required && !this.input.value ? this.messages.required : '';
        if (this.pending) return this.pending.error;
        if (!this.start && !this.end) return this.input.required ? this.messages.required : '';
        if (this.isRange && (!this.start || !this.end)) return this.messages.invalid;
        return this.check(this.start!, this.end);
    }

    /** Localized message for a value that breaks a constraint, or ''. */
    private check(start: Date, end: Date | null): string {
        const m = this.messages;
        const { min, max } = this;
        if (end && this.compare(end, start) < 0) return m.invalid;
        for (const d of end ? [start, end] : [start]) {
            if (min && this.compare(d, min) < 0) return m.min.replace('{date}', this.text(min, this.format));
            if (max && this.compare(d, max) > 0) return m.max.replace('{date}', this.text(max, this.format));
            if (this.kind !== 'time' && this.blocked(d)) return m.disabled;
            const hours = this.options.enabledHours;
            if (hours && this.kind !== 'date' && !hours.includes(d.getHours())) return m.disabled;
        }
        return '';
    }

    private compare(a: Date, b: Date): number {
        if (this.kind === 'date') return compareDay(a, b);
        if (this.kind === 'time') return seconds(a) - seconds(b);
        return a.getTime() - b.getTime();
    }

    private blocked(d: Date): boolean {
        const dates = this.disabledDates;
        if (this.options.disabledDaysOfWeek?.includes(d.getDay())) return true;
        if (typeof dates === 'function') return dates(d);
        return !!dates?.some((x) => sameDay(x, d));
    }

    private parseConstraints(): void {
        const { min, max, disabledDates: dates } = this.options;
        this.min = this.toDate(min);
        this.max = this.toDate(max);
        this.disabledDates = typeof dates === 'function' ? dates : dates?.map((x) => this.toDate(x)).filter((x): x is Date => !!x);
    }

    private setValidity(message: string): void {
        if (!this.display) return;
        // Only the visible control carries the message: the hidden original is excluded from validation.
        this.display.setCustomValidity(message);
    }
}
