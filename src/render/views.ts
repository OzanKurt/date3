import type { Date3 } from '../core/Date3';

export type ViewName = 'days' | 'months' | 'years' | 'time' | 'ranges';

/** What a view gets from the popup that owns it. */
export interface PopupContext {
    inst: Date3;
    /** Day that holds keyboard focus; its month is the one shown. */
    state: { focus: Date };
    /** Switches to another view and focuses it. */
    show(name: ViewName): void;
}

export interface View {
    /** Builds the view's content; called on every render. */
    render(): HTMLElement;
    /** Handles a key; true when state changed and the popup should re-render. */
    key?(e: KeyboardEvent): boolean;
    /** Handles a click on one of the view's buttons. */
    click?(button: HTMLButtonElement): void;
    /** Reacts to a pointer or keyboard focus on one of the view's buttons without re-rendering. */
    hover?(button: HTMLButtonElement): void;
}

export type ViewFactory = (ctx: PopupContext) => View;

export const views = new Map<ViewName, ViewFactory>();

/** Registers a popup view, so later modules add views without editing the popup. */
export function registerView(name: ViewName, factory: ViewFactory): void {
    views.set(name, factory);
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

export function button(className: string, text: string, label = ''): HTMLButtonElement {
    const b = el('button', className, text);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    return b;
}

/** Header with previous, title and next buttons; actions are read from data-action on click. */
export function header(title: string, prev: string, next: string, titleLabel: string): HTMLElement {
    const h = el('div', 'date3__header');
    const p = button('date3__prev', '‹', prev);
    const t = button('date3__title', title, titleLabel);
    const n = button('date3__next', '›', next);
    p.dataset.action = 'prev';
    t.dataset.action = 'title';
    n.dataset.action = 'next';
    h.append(p, t, n);
    return h;
}

/** A `role=grid` table of buttons, `cols` per row, with a roving tabindex on the active one. */
export function grid(cells: HTMLButtonElement[], active: number, cols: number, head?: string[]): HTMLTableElement {
    cells.forEach((c, i) => (c.tabIndex = i === active ? 0 : -1));
    const table = el('table', 'date3__grid');
    table.setAttribute('role', 'grid');
    if (head) {
        const tr = el('tr');
        for (const name of head) {
            const th = el('th', 'date3__weekday', name);
            th.scope = 'col';
            tr.append(th);
        }
        table.appendChild(el('thead')).append(tr);
    }
    const body = table.appendChild(el('tbody'));
    for (let i = 0; i < cells.length; i += cols) {
        const tr = body.appendChild(el('tr'));
        for (const cell of cells.slice(i, i + cols)) {
            const td = tr.appendChild(el('td'));
            td.setAttribute('role', 'gridcell');
            if (cell.classList.contains('is-selected')) td.setAttribute('aria-selected', 'true');
            td.append(cell);
        }
    }
    return table;
}
