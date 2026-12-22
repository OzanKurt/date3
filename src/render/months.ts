import { addMonths, monthNames } from '../core/calendar';
import { button, el, grid, header, registerView, type PopupContext } from './views';

const COLS = 3;

/** Moves focus by `unit` months per cell: 1 in the month view, 12 in the year view. */
function move(ctx: PopupContext, e: KeyboardEvent, unit: number): boolean {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS, PageUp: -12, PageDown: 12 };
    const step = steps[e.key];
    if (!step) return false;
    ctx.state.focus = addMonths(ctx.state.focus, step * unit);
    return true;
}

registerView('months', (ctx) => {
    const { inst } = ctx;
    return {
        render() {
            const f = ctx.state.focus;
            const m = inst.messages;
            const root = el('div', 'date3__months');
            root.append(header(String(f.getFullYear()), m.prevYear, m.nextYear, m.chooseYear));
            const selected = inst.getDate();
            const cells = monthNames(inst.locale, 'short').map((name, i) => {
                const b = button('date3__month', name);
                b.dataset.month = String(i);
                if (selected?.getFullYear() === f.getFullYear() && selected.getMonth() === i) b.classList.add('is-selected');
                return b;
            });
            root.append(grid(cells, f.getMonth(), COLS));
            return root;
        },
        key: (e) => move(ctx, e, 1),
        click(b) {
            const f = ctx.state.focus;
            if (b.dataset.month) {
                ctx.state.focus = addMonths(f, Number(b.dataset.month) - f.getMonth());
                return ctx.show('days');
            }
            if (b.dataset.action === 'title') return ctx.show('years');
            ctx.state.focus = addMonths(f, b.dataset.action === 'prev' ? -12 : 12);
        },
    };
});

registerView('years', (ctx) => {
    const { inst } = ctx;
    return {
        render() {
            const year = ctx.state.focus.getFullYear();
            const first = year - (year % 12);
            const m = inst.messages;
            const root = el('div', 'date3__years');
            root.append(header(`${first} - ${first + 11}`, m.prevYears, m.nextYears, m.chooseYear));
            // No view above years.
            root.querySelector<HTMLButtonElement>('.date3__title')!.disabled = true;
            const selected = inst.getDate()?.getFullYear();
            const cells = Array.from({ length: 12 }, (_, i) => {
                const b = button('date3__year', String(first + i));
                b.dataset.year = String(first + i);
                if (selected === first + i) b.classList.add('is-selected');
                return b;
            });
            root.append(grid(cells, year - first, COLS));
            return root;
        },
        key: (e) => move(ctx, e, 12),
        click(b) {
            const f = ctx.state.focus;
            if (b.dataset.year) {
                ctx.state.focus = addMonths(f, (Number(b.dataset.year) - f.getFullYear()) * 12);
                return ctx.show('months');
            }
            ctx.state.focus = addMonths(f, b.dataset.action === 'prev' ? -144 : 144);
        },
    };
});
