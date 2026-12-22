import { ISO, formatDate, hasDate, hasSeconds, hasTime, is12h, parseDate } from '../src';

it('formats every numeric token', () => {
    const d = new Date(2026, 2, 5, 9, 7, 3);
    expect(formatDate(d, 'DD.MM.YYYY HH:mm:ss')).toBe('05.03.2026 09:07:03');
    expect(formatDate(d, 'D/M/YY h:mm A')).toBe('5/3/26 9:07 AM');
    expect(formatDate(d, '[at] HH:mm')).toBe('at 09:07');
});
it('formats and parses month names through Intl', () => {
    const d = new Date(2026, 2, 5);
    expect(formatDate(d, 'D MMMM YYYY', 'tr')).toBe('5 Mart 2026');
    expect(parseDate('5 mart 2026', 'D MMMM YYYY', 'tr')?.getMonth()).toBe(2);
});
it('parses names without case or diacritics and checks the weekday', () => {
    expect(parseDate('1 SUBAT 2026', 'D MMMM YYYY', 'tr')?.getMonth()).toBe(1);
    expect(parseDate('1 mayis 2026', 'D MMMM YYYY', 'tr')?.getMonth()).toBe(4);
    expect(parseDate('Thursday 5 Mar 2026', 'dddd D MMM YYYY')?.getDate()).toBe(5);
    expect(parseDate('Friday 5 Mar 2026', 'dddd D MMM YYYY')).toBeNull();
});
it('parses back what it formats', () => {
    for (const f of ['DD-MM-YYYY', 'YYYY-MM-DD', 'DD.MM.YYYY HH:mm', 'MM/DD/YYYY hh:mm A', ISO.datetime]) {
        const d = new Date(2026, 11, 31, 23, 59);
        const day = new Date(2026, 11, 31);
        expect(parseDate(formatDate(d, f), f)?.getTime()).toBe((hasTime(f) ? d : day).getTime());
    }
});
it('rejects impossible dates instead of rolling over', () => {
    expect(parseDate('31.02.2026', 'DD.MM.YYYY')).toBeNull();
    expect(parseDate('2026', 'DD.MM.YYYY')).toBeNull();
    expect(parseDate('1.3.26', 'DD.MM.YYYY')).toBeNull();
    expect(parseDate('25:00', 'HH:mm')).toBeNull();
    expect(parseDate('13:00 PM', 'hh:mm A')).toBeNull();
});
it('accepts unpadded input for padded tokens', () => {
    expect(parseDate('1.3.2026', 'DD.MM.YYYY')?.getDate()).toBe(1);
});
it('anchors time-only formats to 2000-01-01 and maps 12 AM to midnight', () => {
    const d = parseDate('12:30 am', 'hh:mm a')!;
    expect([d.toDateString(), d.getHours(), d.getMinutes()]).toEqual([new Date(2000, 0, 1).toDateString(), 0, 30]);
});
it('detects format parts', () => {
    expect([hasDate('HH:mm'), hasTime('HH:mm'), is12h('hh:mm A'), hasSeconds('HH:mm:ss')]).toEqual([false, true, true, true]);
});
