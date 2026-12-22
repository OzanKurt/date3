import { is12h } from '../core/format';
import { halfOff, hourOff, pad, shown, timeRoot, timeUis } from './time-digital';
import { button, el } from './views';

const SVG = 'http://www.w3.org/2000/svg';
/** Tick rings as a percentage of the face: 12-hour and minute ticks sit on the outer one, 13 to 00 inside. */
const OUTER = 40;
const INNER = 26;

/** Clock face: hours, then minutes. A click, a drag or Enter picks; ArrowUp/Down turn the value by one step. */
timeUis.dial = (inst, end) => {
    const root = timeRoot(inst, end);
    let stage: 'hours' | 'minutes' = 'hours';
    /** Value turned with the keyboard or a drag and not picked yet. */
    let turned: Date | null = null;
    let dragging = false;
    /** The click that follows a drag's pointerup was already handled. */
    let skip = false;

    const value = () => (turned ? new Date(turned) : shown(inst, end));
    const twelve = () => is12h(inst.format);
    const face = () => root.querySelector<HTMLElement>('.date3__face');

    function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
        const node = document.createElementNS(SVG, tag);
        for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
        return node;
    }

    function render(): void {
        const m = inst.messages;
        const v = value();
        const h = v.getHours();
        const min = v.getMinutes();
        const pm = h >= 12;
        const hours = stage === 'hours';
        const step = inst.options.minuteStep;
        const dial = el('div', 'date3__dial');
        const f = dial.appendChild(el('div', `date3__face date3__dial-${stage}`));
        f.tabIndex = 0;
        f.setAttribute('role', 'slider');
        f.setAttribute('aria-label', hours ? m.hours : m.minutes);
        f.setAttribute('aria-valuemin', '0');
        f.setAttribute('aria-valuemax', hours ? '23' : '59');
        f.setAttribute('aria-valuenow', String(hours ? h : min));
        f.setAttribute('aria-valuetext', `${pad(h)}:${pad(min)}`);

        const inner = hours && !twelve() && (h === 0 || h > 12);
        const angle = hours ? (h % 12) * 30 : min * 6;
        const face = svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
        face.append(
            svg('circle', { class: 'date3__face-bg', cx: 50, cy: 50, r: 49 }),
            svg('line', { class: 'date3__hand', x1: 50, y1: 50, x2: 50, y2: 50 - (inner ? INNER : OUTER), transform: `rotate(${angle} 50 50)` }),
            svg('circle', { class: 'date3__hand-dot', cx: 50, cy: 50, r: 1.5 }),
        );
        f.append(face);

        const ticks = f.appendChild(el('div', 'date3__ticks'));
        // The slider carries the value for assistive technology; the ticks are for the pointer.
        ticks.setAttribute('aria-hidden', 'true');
        const tick = (i: number, ring: number, value: number, selected: boolean, disabled: boolean) => {
            const b = button('date3__tick', pad(value));
            const a = (i * 30 * Math.PI) / 180;
            b.style.left = `${50 + ring * Math.sin(a)}%`;
            b.style.top = `${50 - ring * Math.cos(a)}%`;
            b.dataset.value = String(value);
            b.tabIndex = -1;
            b.classList.toggle('is-selected', selected);
            b.classList.toggle('is-inner', ring === INNER);
            b.disabled = disabled;
            ticks.append(b);
        };
        for (let i = 0; i < 12; i++) {
            if (!hours) tick(i, OUTER, i * 5, min === i * 5, (i * 5) % step > 0);
            else if (twelve()) tick(i, OUTER, i || 12, h % 12 === i, hourOff(inst, i + (pm ? 12 : 0)));
            else {
                tick(i, OUTER, i || 12, h === (i || 12), hourOff(inst, i || 12));
                const x = i ? i + 12 : 0;
                tick(i, INNER, x, h === x, hourOff(inst, x));
            }
        }

        const bar = dial.appendChild(el('div', 'date3__dial-bar'));
        const readout = (name: typeof stage, text: string, label: string) => {
            const b = button('date3__readout', text, label);
            b.dataset.stage = name;
            b.classList.toggle('is-active', name === stage);
            b.setAttribute('aria-pressed', String(name === stage));
            bar.append(b);
        };
        readout('hours', pad(twelve() ? h % 12 || 12 : h), m.hours);
        bar.append(':');
        readout('minutes', pad(min), m.minutes);
        if (twelve()) {
            const toggle = bar.appendChild(button('date3__ampm', pm ? m.pm : m.am, `${m.am}/${m.pm}`));
            toggle.disabled = halfOff(inst, !pm);
        }
        root.replaceChildren(dial);
    }

    /** Turns the value to an hour (0-23) or a minute, skipping disabled hours. */
    function set(n: number): boolean {
        const t = value();
        if (stage === 'minutes') t.setMinutes(n);
        else if (hourOff(inst, n)) return false;
        else t.setHours(n);
        turned = t;
        return true;
    }

    /** Picks the turned value; hours move on to minutes, and close (Enter) applies a picked minute and closes. */
    function pick(close: boolean): void {
        const t = value();
        const hours = stage === 'hours';
        turned = null;
        stage = 'minutes';
        // pickTime has re-rendered the popup, this view included.
        inst.pickTime(t, end, !hours && (close || !!inst.options.autoclose));
        if (root.isConnected) face()?.focus();
    }

    /** The tick nearest to a pointer position: angle picks the number, distance the ring of a 24-hour face. */
    function at(e: PointerEvent): number {
        const r = face()!.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        const deg = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
        if (stage === 'minutes') {
            const mm = Math.round(deg / 6) % 60;
            return mm - (mm % inst.options.minuteStep);
        }
        const i = Math.round(deg / 30) % 12;
        if (twelve()) return i + (value().getHours() >= 12 ? 12 : 0);
        return Math.hypot(x, y) < (r.width * (OUTER + INNER)) / 200 ? (i ? i + 12 : 0) : i || 12;
    }

    inst.onOpen(root, 'click', (e) => {
        const b = (e.target as Element).closest<HTMLButtonElement>('button');
        const was = skip;
        skip = false;
        if (!b) return;
        e.stopPropagation();
        if (was || b.disabled) return;
        if (b.dataset.stage) {
            stage = b.dataset.stage as typeof stage;
            turned = null;
            render();
            return face()?.focus();
        }
        if (b.classList.contains('date3__ampm')) {
            const t = value();
            t.setHours((t.getHours() + 12) % 24);
            turned = null;
            inst.pickTime(t, end);
            return root.querySelector<HTMLElement>('.date3__ampm')?.focus();
        }
        const n = +b.dataset.value!;
        if (set(stage === 'hours' && twelve() ? (n % 12) + (value().getHours() >= 12 ? 12 : 0) : n)) pick(false);
    });
    inst.onOpen(root, 'keydown', (e) => {
        const k = e as KeyboardEvent;
        skip = false;
        if (!(k.target as Element).classList.contains('date3__face')) return;
        const dir = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[k.key];
        if (k.key === 'Enter') pick(true);
        else if (dir) {
            const v = value();
            if (stage === 'minutes') {
                const step = inst.options.minuteStep;
                set((v.getMinutes() - (v.getMinutes() % step) + dir * step + 60) % 60);
            } else {
                // Bounded: a day of disabled hours means there is nothing to turn to.
                for (let h = v.getHours(), i = 0; i < 24; i++) if (set((h = (h + dir + 24) % 24))) break;
            }
            render();
            face()?.focus();
        } else return;
        k.preventDefault();
        k.stopPropagation();
    });
    inst.onOpen(root, 'pointerdown', (e) => {
        const p = e as PointerEvent;
        skip = false;
        if (!(p.target as Element).closest('.date3__face')) return;
        // No text selection or scrolling while turning.
        p.preventDefault();
        dragging = true;
        root.setPointerCapture?.(p.pointerId);
        if (set(at(p))) render();
    });
    inst.onOpen(root, 'pointermove', (e) => {
        if (dragging && set(at(e as PointerEvent))) render();
    });
    inst.onOpen(root, 'pointerup', () => {
        if (!dragging) return;
        dragging = false;
        skip = true;
        pick(false);
    });
    inst.onOpen(root, 'pointercancel', () => {
        dragging = false;
        turned = null;
        render();
    });
    return { root, render };
};
