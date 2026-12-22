/**
 * Angular standalone directive with ControlValueAccessor.
 *
 *   <input [formControl]="due" date3>
 *   <input [formControl]="due" [date3]="{ mode: 'datetime' }">
 *
 * The control value is the stored value (ISO for native-like modes, else `submitFormat` or `format`).
 * Option changes go through `setOptions`; the instance is never rebuilt.
 */
import { Directive, ElementRef, forwardRef, inject, Input, NgZone, OnChanges, OnDestroy, OnInit } from '@angular/core';
import { NG_VALUE_ACCESSOR } from '@angular/forms';
import type { ControlValueAccessor } from '@angular/forms';
import { Date3 } from '../../core/Date3';
import type { Date3Options } from '../../types';

@Directive({
    selector: 'input[date3]',
    standalone: true,
    exportAs: 'date3',
    providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Date3Directive), multi: true }],
})
export class Date3Directive implements OnInit, OnChanges, OnDestroy, ControlValueAccessor {
    /** `''` when used as a bare attribute. */
    @Input() date3: Partial<Date3Options> | '' = '';

    instance: Date3 | null = null;
    private pending: string | null = null;
    private pushing = false;
    private onChange: (v: string) => void = () => {};
    private onTouched: () => void = () => {};
    private offBlur: (() => void) | null = null;

    // inject() rather than constructor parameters: JIT (TestBed) needs no decorator metadata.
    private el: ElementRef<HTMLInputElement> = inject(ElementRef);
    private zone = inject(NgZone);

    private get options(): Partial<Date3Options> {
        return this.date3 || {};
    }

    ngOnInit(): void {
        if (typeof document === 'undefined') return;
        const input = this.el.nativeElement;
        if (this.pending !== null) input.value = this.pending;
        const d = this.zone.runOutsideAngular(() => new Date3(input, this.options));
        this.instance = d;
        d.on('change', ({ value }) => this.pushing || this.zone.run(() => this.onChange(value)));
        const target = d.display ?? input;
        const blur = (): void => this.zone.run(() => this.onTouched());
        target.addEventListener('blur', blur);
        this.offBlur = () => target.removeEventListener('blur', blur);
    }

    ngOnChanges(): void {
        this.instance?.setOptions(this.options);
    }

    ngOnDestroy(): void {
        this.offBlur?.();
        this.offBlur = null;
        this.instance?.destroy();
        this.instance = null;
    }

    writeValue(value: string | null): void {
        const v = value ?? '';
        const d = this.instance;
        if (!d) this.pending = v;
        else if (v !== d.input.value) {
            // Through the value hook, which re-syncs the display; a write from the form is not a change.
            this.pushing = true;
            try {
                d.input.value = v;
            } finally {
                this.pushing = false;
            }
        }
    }

    registerOnChange(fn: (v: string) => void): void {
        this.onChange = fn;
    }

    registerOnTouched(fn: () => void): void {
        this.onTouched = fn;
    }

    setDisabledState(disabled: boolean): void {
        this.el.nativeElement.disabled = disabled;
        if (this.instance?.display) this.instance.display.disabled = disabled;
    }
}
