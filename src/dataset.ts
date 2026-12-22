import type { Date3Options } from './types';

const MODES = new Set(['date', 'time', 'datetime', 'range', 'datetime-range']);
const NUMBER_LISTS = new Set(['disabledDaysOfWeek', 'enabledHours']);
const STRINGS = new Set(['mode', 'format', 'submitFormat', 'locale', 'native', 'min', 'max', 'timeUi', 'separator', 'endInput', 'appendTo', 'opens', 'drops']);

const parseValue = (key: string, v: string): unknown => {
    if (NUMBER_LISTS.has(key) || key === 'disabledDates') {
        const list = v.split(',').map((s) => s.trim()).filter(Boolean);
        return NUMBER_LISTS.has(key) ? list.map(Number) : list;
    }
    if (STRINGS.has(key)) return v;
    if (v === 'true' || v === '') return true;
    if (v === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    return v;
};

/**
 * Options from data attributes: `data-date3`, `data-date3="range"`, `data-date3-minute-step="5"`,
 * or JSON: `data-date3='{"mode":"time","minuteStep":5}'`. Returns null without data-date3.
 */
export function fromDataset(el: HTMLElement): Partial<Date3Options> | null {
    const raw = el.dataset.date3?.trim();
    if (raw === undefined) return null;
    const opts: Record<string, unknown> = raw.startsWith('{') ? (JSON.parse(raw) as Record<string, unknown>) : MODES.has(raw) ? { mode: raw } : {};
    for (const [k, v] of Object.entries(el.dataset)) {
        const m = /^date3([A-Z]\w*)$/.exec(k);
        // data-date3-type is date3's own record of the original input type.
        if (!m || v === undefined || k === 'date3Type') continue;
        const key = m[1]![0]!.toLowerCase() + m[1]!.slice(1);
        opts[key] = parseValue(key, v);
    }
    return opts as Partial<Date3Options>;
}
