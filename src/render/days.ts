import { addDays, addMonths, compareDay, monthGrid, sameDay, weekStart, weekdayNames } from '../core/calendar';
import { ISO, formatDate, parseDate } from '../core/format';
import { button, el, grid, header, registerView } from './views';

registerView('days', (ctx) => {
    const { inst } = ctx;
    const firstDay = () => inst.options.weekStart ?? weekStart(inst.locale);
    return {
        render() {
            const f = ctx.state.focus;
            const { locale, messages: m } = inst;
            const ws = firstDay();
            const root = el('div', 'date3__days');
            root.append(header(new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(f), m.prevMonth, m.nextMonth, m.chooseMonth));
            const range = inst.options.mode === 'range' || inst.options.mode === 'datetime-range';
            const [start, end] = range ? inst.getRange() : [inst.getDate(), null];
            const today = new Date();
            const label = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
            const days = monthGrid(f.getFullYear(), f.getMonth(), ws);
            const cells = days.map((d) => {
                const b = button('date3__day', String(d.getDate()), label.format(d));
                const cls = b.classList;
                b.dataset.date = formatDate(d, ISO.date);
                if (sameDay(d, today)) {
                    cls.add('is-today');
                    b.setAttribute('aria-current', 'date');
                }
                if ((start && sameDay(d, start)) || (end && sameDay(d, end))) cls.add('is-selected');
                if (d.getMonth() !== f.getMonth()) cls.add('is-outside');
                if (inst.isDisabled(d)) {
                    cls.add('is-disabled');
                    b.disabled = true;
                }
                if (start && end) {
                    if (sameDay(d, start)) cls.add('is-range-start');
                    if (sameDay(d, end)) cls.add('is-range-end');
                    if (compareDay(d, start) > 0 && compareDay(d, end) < 0) cls.add('is-in-range');
                }
                return b;
            });
            root.append(grid(cells, days.findIndex((d) => sameDay(d, f)), 7, weekdayNames(locale, ws, 'short')));
            return root;
        },
        key(e) {
            const f = ctx.state.focus;
            const lead = (f.getDay() - firstDay() + 7) % 7;
            const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
            let step = steps[e.key] ?? 0;
            let next: Date;
            if (step) next = addDays(f, step);
            else if (e.key === 'PageUp' || e.key === 'PageDown') next = addMonths(f, (e.key === 'PageUp' ? -1 : 1) * (e.shiftKey ? 12 : 1));
            else if (e.key === 'Home' || e.key === 'End') {
                const home = e.key === 'Home';
                next = addDays(f, home ? -lead : 6 - lead);
                // Skip disabled days inward, toward the rest of the week.
                step = home ? 1 : -1;
            } else return false;
            step ||= compareDay(next, f) < 0 ? -1 : 1;
            // Bounded: a year of disabled days in a row means there is nothing to move to.
            for (let i = 0; i < 366 && inst.isDisabled(next); i++) next = addDays(next, step);
            if (!inst.isDisabled(next)) ctx.state.focus = next;
            return true;
        },
        click(b) {
            if (b.dataset.date) return inst.pick(parseDate(b.dataset.date, ISO.date));
            if (b.dataset.action === 'title') return ctx.show('months');
            ctx.state.focus = addMonths(ctx.state.focus, b.dataset.action === 'prev' ? -1 : 1);
        },
    };
});
