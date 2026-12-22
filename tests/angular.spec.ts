import { describe, expect, it, vi } from 'vitest';
import '@angular/compiler';
import { Component, ElementRef, Injector, NgZone, provideZonelessChangeDetection, runInInjectionContext } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { Date3 } from '../src';
import { Date3Directive } from '../src/frameworks/angular';

const zone = { run: (fn: () => unknown) => fn(), runOutsideAngular: (fn: () => unknown) => fn() };

describe('angular', () => {
    it('Angular directive is a ControlValueAccessor over the stored value', () => {
        const el = document.createElement('input');
        document.body.append(el);
        const injector = Injector.create({ providers: [{ provide: ElementRef, useValue: new ElementRef(el) }, { provide: NgZone, useValue: zone }] });
        const dir = runInInjectionContext(injector, () => new Date3Directive());
        const onChange = vi.fn();
        dir.registerOnChange(onChange);
        dir.writeValue('02.01.2026');
        dir.ngOnInit();
        const inst = Date3.get(el)!;
        expect(inst.display!.value).toBe('02.01.2026');
        inst.setDate(new Date(2026, 0, 3));
        expect(onChange).toHaveBeenLastCalledWith('03.01.2026');
        dir.writeValue('05.01.2026');
        expect(inst.getDate()?.getDate()).toBe(5);
        expect(onChange).toHaveBeenCalledTimes(1);
        dir.date3 = { format: 'YYYY-MM-DD' };
        dir.ngOnChanges();
        expect(Date3.get(el)).toBe(inst);
        expect(inst.display!.value).toBe('2026-01-05');
        dir.ngOnDestroy();
        expect(Date3.get(el)).toBeUndefined();
    });
});

@Component({
    standalone: true,
    imports: [ReactiveFormsModule, Date3Directive],
    template: '<input name="t" [formControl]="due" date3>',
})
class Host {
    due = new FormControl('02.01.2026', { nonNullable: true });
}

describe('angular TestBed', () => {
    it('binds a FormControl through NG_VALUE_ACCESSOR', async () => {
        TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
        TestBed.configureTestingModule({ imports: [Host], providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(Host);
        await fixture.whenStable();
        const el = fixture.nativeElement.querySelector('input[name="t"]') as HTMLInputElement;
        const inst = Date3.get(el)!;
        expect(inst.display!.value).toBe('02.01.2026');
        inst.setDate(new Date(2026, 0, 3));
        expect(fixture.componentInstance.due.value).toBe('03.01.2026');
        expect(fixture.componentInstance.due.dirty).toBe(true);
        fixture.componentInstance.due.setValue('05.01.2026');
        expect(inst.getDate()?.getDate()).toBe(5);
        fixture.componentInstance.due.disable();
        expect(inst.display!.disabled).toBe(true);
        fixture.destroy();
        expect(Date3.get(el)).toBeUndefined();
        TestBed.resetTestEnvironment();
    });
});
