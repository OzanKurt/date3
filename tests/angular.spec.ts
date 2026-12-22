import { describe, expect, it, vi } from 'vitest';
import '@angular/compiler';
import { ElementRef, type NgZone } from '@angular/core';
import { Date3 } from '../src';
import { Date3Directive } from '../src/frameworks/angular';

const zone = { run: (fn: () => unknown) => fn(), runOutsideAngular: (fn: () => unknown) => fn() } as unknown as NgZone;

describe('angular', () => {
    it('Angular directive is a ControlValueAccessor over the stored value', () => {
        const el = document.createElement('input');
        document.body.append(el);
        const dir = new Date3Directive(new ElementRef(el), zone);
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
