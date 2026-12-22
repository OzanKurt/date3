import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Date3 } from '../src';
import { click, key, make, mount, typeText } from './helpers';

beforeEach(() => {
    // Only Date: the form reset handler relies on a real setTimeout.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 2, 15, 12, 34));
});

afterEach(() => {
    document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
    document.body.innerHTML = '';
    vi.useRealTimers();
});

const popup = () => document.querySelector('.date3__popup');

describe('time', () => {
    it('picks a time in the digital columns', () => {
        const d = make({ mode: 'time', format: 'HH:mm', minuteStep: 15 });
        d.open();
        click('.date3__col-hours [data-value="9"]'); click('.date3__col-minutes [data-value="45"]');
        expect(d.input.value).toBe('09:45');
        expect(document.querySelectorAll('.date3__col-minutes [role=option]')).toHaveLength(4);
    });
    it('uses AM/PM for 12-hour formats', () => {
        const d = make({ mode: 'time', format: 'hh:mm A' });
        d.open(); click('.date3__col-hours [data-value="7"]'); click('.date3__col-ampm [data-value="PM"]');
        expect(d.input.value).toMatch(/^07:\d\d PM$/);
    });
    it('picks hours then minutes on the dial with the keyboard', () => {
        const d = make({ mode: 'time', timeUi: 'dial', value: '10:00' });
        d.open();
        key(document.activeElement as HTMLElement, 'ArrowUp'); key(document.activeElement as HTMLElement, 'Enter');
        key(document.activeElement as HTMLElement, 'ArrowUp'); key(document.activeElement as HTMLElement, 'Enter');
        expect(d.input.value).toBe('11:01');
    });
    it('combines a day and a time in datetime mode', () => {
        const d = make({ mode: 'datetime', value: '15.03.2026 10:00' });
        d.open(); click('[data-date="2026-03-16"]'); click('.date3__col-hours [data-value="14"]');
        expect(d.input.value).toBe('16.03.2026 14:00');
    });
    it('disables hours outside enabledHours', () => {
        const d = make({ mode: 'time', enabledHours: [9, 10, 11] });
        d.open();
        expect(document.querySelector('.date3__col-hours [data-value="8"]')!.getAttribute('aria-disabled')).toBe('true');
    });
    it('stores ISO for native time and datetime-local inputs', () => {
        const root = mount('<input type="time"><input type="datetime-local">');
        const [t, dt] = root.querySelectorAll('input');
        const a = new Date3(t!, { native: 'always' }); const b = new Date3(dt!, { native: 'always' });
        a.setDate(new Date(2026, 2, 15, 8, 5)); b.setDate(new Date(2026, 2, 15, 8, 5));
        expect([t!.value, dt!.value]).toEqual(['08:05', '2026-03-15T08:05']);
    });

    it('infers the mode from native time and datetime-local inputs', () => {
        const root = mount('<input type="time"><input type="datetime-local">');
        const [t, dt] = root.querySelectorAll('input');
        expect([new Date3(t!, { native: 'always' }).options.mode, new Date3(dt!, { native: 'always' }).options.mode]).toEqual(['time', 'datetime']);
        expect(Date3.get(t!)!.display!.value).toBe('');
    });
    it('moves within a column with the arrows, selects with Enter and closes', () => {
        const d = make({ mode: 'time', value: '10:00' });
        d.open();
        const active = document.activeElement as HTMLElement;
        expect(active.closest('.date3__col-hours') && active.dataset.value).toBe('10');
        key(active, 'ArrowDown');
        expect((document.activeElement as HTMLElement).dataset.value).toBe('11');
        expect(d.input.value).toBe('10:00');
        key(document.activeElement as HTMLElement, 'Enter');
        expect(d.input.value).toBe('11:00');
        expect(popup()).toBeNull();
    });
    it('keeps the popup open after a click and keeps focus on the picked option', () => {
        const d = make({ mode: 'time', value: '10:00' });
        d.open();
        click('.date3__col-minutes [data-value="30"]');
        expect(popup()).not.toBeNull();
        expect((document.activeElement as HTMLElement).dataset.value).toBe('30');
        expect(document.querySelector('.date3__col-minutes [data-value="30"]')!.getAttribute('aria-selected')).toBe('true');
        expect(d.input.value).toBe('10:30');
    });
    it('shows a seconds column when the format has seconds', () => {
        const d = make({ mode: 'time', format: 'HH:mm:ss', value: '10:00:00' });
        d.open(); click('.date3__col-seconds [data-value="7"]');
        expect(d.input.value).toBe('10:00:07');
    });
    it('rounds typed minutes down to minuteStep', () => {
        const d = make({ mode: 'time', minuteStep: 15 });
        typeText(d.display!, '10:52');
        key(d.display!, 'Enter');
        expect(d.input.value).toBe('10:45');
    });
    it('fills in the current time with Now', () => {
        const d = make({ mode: 'time', minuteStep: 5 });
        d.open(); click('.date3__now');
        expect(d.input.value).toBe('12:30');
        expect(document.querySelector('.date3__today')).toBeNull();
    });
    it('picks a 24-hour time on the dial with clicks', () => {
        const d = make({ mode: 'time', timeUi: 'dial', value: '10:00' });
        d.open();
        click('.date3__dial-hours .date3__tick[data-value="15"]');
        expect(document.querySelector('.date3__dial-minutes')).not.toBeNull();
        click('.date3__dial-minutes .date3__tick[data-value="20"]');
        expect(d.input.value).toBe('15:20');
    });
    it('toggles AM/PM on a 12-hour dial', () => {
        const d = make({ mode: 'time', timeUi: 'dial', format: 'hh:mm A', value: '10:00 AM' });
        d.open();
        expect(document.querySelectorAll('.date3__dial-hours .date3__tick')).toHaveLength(12);
        click('.date3__dial .date3__ampm');
        expect(d.input.value).toBe('10:00 PM');
    });
    it('waits for Apply in datetime mode without autoApply', () => {
        const d = make({ mode: 'datetime', autoApply: false, value: '15.03.2026 10:00' });
        d.open(); click('[data-date="2026-03-16"]'); click('.date3__col-hours [data-value="14"]');
        expect(d.input.value).toBe('15.03.2026 10:00');
        click('.date3__apply');
        expect(d.input.value).toBe('16.03.2026 14:00');
        expect(popup()).toBeNull();
    });
    it('sets the time of each end in a datetime range', () => {
        const d = make({ mode: 'datetime-range', value: '01.03.2026 08:00 - 02.03.2026 17:30' });
        d.open();
        expect(document.querySelectorAll('.date3__time')).toHaveLength(2);
        click('.date3__time:last-of-type .date3__col-hours [data-value="18"]');
        click('.date3__time:first-of-type .date3__col-minutes [data-value="15"]');
        expect(d.input.value).toBe('01.03.2026 08:15 - 02.03.2026 18:30');
    });
    it('keeps a datetime range open for its times after the second day', () => {
        const d = make({ mode: 'datetime-range', value: '01.03.2026 08:00 - 02.03.2026 17:30' });
        d.open(); click('[data-date="2026-03-10"]'); click('[data-date="2026-03-12"]');
        expect(popup()).not.toBeNull();
        expect(d.input.value).toBe('10.03.2026 08:00 - 12.03.2026 17:30');
    });
    it('switches between day and time tabs on narrow screens', () => {
        vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('max-width') }));
        try {
            const d = make({ mode: 'datetime', value: '15.03.2026 10:00' });
            d.open();
            expect(document.querySelector('.date3__time')).toBeNull();
            click('.date3__tab[data-tab="time"]');
            expect(document.querySelector('.date3__days')).toBeNull();
            expect(document.activeElement).toBe(document.querySelector('.date3__tab[data-tab="time"]'));
            click('.date3__col-hours [data-value="14"]');
            expect(d.input.value).toBe('15.03.2026 14:00');
        } finally {
            vi.unstubAllGlobals();
        }
    });

    describe('on a spring-forward day', () => {
        // Europe/Berlin skips 02:00 to 03:00 on 2026-03-29.
        beforeEach(() => vi.setSystemTime(new Date(2026, 2, 29, 12)));
        it('keeps 02:30 through a minute pick', () => {
            const d = make({ mode: 'time', value: '02:30' });
            expect(d.input.value).toBe('02:30');
            d.open(); click('.date3__col-minutes [data-value="30"]');
            expect(d.input.value).toBe('02:30');
        });
        it('picks hour 2', () => {
            const d = make({ mode: 'time' });
            d.open(); click('.date3__col-hours [data-value="2"]');
            expect(d.input.value).toMatch(/^02:/);
        });
        it('turns the dial from 3 down to 2', () => {
            const d = make({ mode: 'time', timeUi: 'dial', value: '03:00' });
            d.open();
            key(document.activeElement as HTMLElement, 'ArrowDown'); key(document.activeElement as HTMLElement, 'Enter');
            expect(d.input.value).toBe('02:00');
        });
    });
    it('starts an empty value at the first enabled hour', () => {
        const d = make({ mode: 'time', enabledHours: [11, 9, 10] });
        d.open(); click('.date3__col-minutes [data-value="15"]');
        expect(d.input.value).toBe('09:15');
        const e = make({ mode: 'datetime', enabledHours: [9] });
        e.open(); click('[data-date="2026-03-16"]');
        expect(e.input.value).toBe('16.03.2026 09:00');
    });
    it('starts an empty value at a time-only min', () => {
        const d = make({ mode: 'time', min: '08:30' });
        d.open(); click('.date3__col-minutes [data-value="45"]');
        expect(d.input.value).toBe('08:45');
    });
    it('disables AM or PM when every hour of that half is disabled', () => {
        make({ mode: 'time', format: 'hh:mm A', enabledHours: [9, 10] }).open();
        expect([...document.querySelectorAll('.date3__col-ampm [role=option]')].map((o) => o.getAttribute('aria-disabled'))).toEqual([null, 'true']);
        document.querySelectorAll('input').forEach((i) => Date3.get(i)?.destroy());
        make({ mode: 'time', format: 'hh:mm A', timeUi: 'dial', enabledHours: [9, 10], value: '09:00 AM' }).open();
        expect(document.querySelector<HTMLButtonElement>('.date3__ampm')!.disabled).toBe(true);
    });
});
