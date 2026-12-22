import { addDays, addMonths, compareDay, monthGrid, sameDay, weekStart, weekdayNames } from '../core/calendar';
import { ISO, formatDate, parseDate } from '../core/format';
import { button, el, grid, header, registerView } from './views';

registerView('days', (ctx) => {
    const { inst } = ctx;
    const firstDay = () => inst.options.weekStart ?? weekStart(inst.locale);
    /** Root of the last render, for the hover preview. */
    let last: HTMLElement | null = null;
    return {
        render() {
            const f = ctx.state.focus;
            const { locale, messages: m } = inst;
            const ws = firstDay();
            const title = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
            const root = el('div', 'date3__days');
            const [start, end] = inst.selection;
            const today = new Date();
            const label = new Intl.DateTimeFormat(locale, { dateStyle: 'full' });
            const head = weekdayNames(locale, ws, 'short');
            const panes = el('div', 'date3__panes');
            // Ranges always render two months; CSS hides the second in a narrow popup.
            const months = inst.isRange ? [f, addMonths(f, 1)] : [f];
            months.forEach((month, i) => {
                const days = monthGrid(month.getFullYear(), month.getMonth(), ws);
                const cells = days.map((d) => {
                    const b = button('date3__day', String(d.getDate()), label.format(d));
                    const cls = b.classList;
                    b.dataset.date = formatDate(d, ISO.date);
                    if (sameDay(d, today)) {
                        cls.add('is-today');
                        b.setAttribute('aria-current', 'date');
                    }
                    if ((start && sameDay(d, start)) || (end && sameDay(d, end))) cls.add('is-selected');
                    if (d.getMonth() !== month.getMonth()) cls.add('is-outside');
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
                const pane = panes.appendChild(el('div', 'date3__pane'));
                pane.append(i ? el('div', 'date3__caption', title.format(month)) : header(title.format(month), m.prevMonth, m.nextMonth, m.chooseMonth));
                // Only the focused month holds the roving tabindex.
                pane.append(grid(cells, i ? -1 : days.findIndex((d) => sameDay(d, f)), 7, head));
            });
            root.append(panes);
            last = root;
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
            const d = b.dataset.date && parseDate(b.dataset.date, ISO.date);
            if (d) {
                // Focus follows the picked day unless that would page the calendar away from it.
                if (d.getMonth() === ctx.state.focus.getMonth() && d.getFullYear() === ctx.state.focus.getFullYear()) ctx.state.focus = d;
                return inst.pick(d);
            }
            if (b.dataset.action === 'title') return ctx.show('months');
            ctx.state.focus = addMonths(ctx.state.focus, b.dataset.action === 'prev' ? -1 : 1);
        },
        hover(b) {
            // Preview the range between the first pick and the day under the pointer or keyboard focus.
            const anchor = inst.anchor;
            const to = b.dataset.date && parseDate(b.dataset.date, ISO.date);
            if (!anchor || !to || !last) return;
            const [lo, hi] = compareDay(to, anchor) < 0 ? [to, anchor] : [anchor, to];
            for (const c of last.querySelectorAll<HTMLButtonElement>('.date3__day')) {
                const d = parseDate(c.dataset.date!, ISO.date)!;
                c.classList.toggle('is-in-range', !sameDay(d, anchor) && compareDay(d, lo) >= 0 && compareDay(d, hi) <= 0);
            }
        },
    };
});
