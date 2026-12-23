import type { Messages } from './i18n';

export type Date3Mode = 'date' | 'time' | 'datetime' | 'range' | 'datetime-range';

export interface Date3Options {
    /** What is picked: one date, a time, both, or a range of either. */
    mode: Date3Mode;
    /** Display format; defaults by mode to `DD.MM.YYYY`, `HH:mm` or `DD.MM.YYYY HH:mm`. */
    format?: string;
    /** Format of the value stored on the original input; defaults to ISO for native types, else `format`. */
    submitFormat?: string;
    /** Locale for names and messages; defaults to `<html lang>`, then `navigator.language`. */
    locale?: string;
    /** When to take over native date inputs: `auto` leaves them alone on coarse pointers. */
    native: 'auto' | 'always' | 'never';
    /** Earliest allowed value. */
    min?: Date | string;
    /** Latest allowed value. */
    max?: Date | string;
    /** Dates that cannot be picked or typed, as a list or a predicate. */
    disabledDates?: (Date | string)[] | ((d: Date) => boolean);
    /** Weekdays that cannot be picked, 0 is Sunday. */
    disabledDaysOfWeek?: number[];
    /** Hours that can be picked; all when unset. */
    enabledHours?: number[];
    /** Minute increment of the time picker. */
    minuteStep: number;
    /** Time picker style: scrolling columns, a clock face, a digital clock with up and down buttons, or the same as seven-segment digits. */
    timeUi: 'digital' | 'dial' | 'clock' | 'lcd';
    /** Text between start and end of a range. */
    separator: string;
    /** Second input that stores the range end instead of joining both into one value. */
    endInput?: HTMLInputElement | string;
    /** Preset ranges shown next to the calendar. */
    ranges?: Record<string, [Date | string, Date | string]>;
    /** Commit a pick without an Apply button. */
    autoApply: boolean;
    /** Where the popup is attached. */
    appendTo: 'body' | 'parent' | HTMLElement;
    /** First day of the week, 0 is Sunday; defaults from the locale. */
    weekStart?: number;
    /** Reserved for an inline calendar. */
    inline?: false;
    /** Side of the field the popup lines up with: `right` means it extends rightwards (the default). */
    opens?: 'left' | 'right' | 'center';
    /** Open below or above the field; `auto` (the default) picks the side with room. */
    drops?: 'up' | 'down' | 'auto';
    /** @internal Compat: picks leave the input's text to the page, which also owns its validity. */
    manual?: boolean;
    /** @internal Compat: a minute picked on the dial closes the popup. */
    autoclose?: boolean;
    /** @internal Compat: where the time views start while the value is empty; nothing is written. */
    seed?: () => Date | null;
    /** @internal Compat: called after the user applies a value in the popup, once it has closed. */
    onApply?: (preset?: string) => void;
    /** Overrides for UI strings. */
    messages?: Partial<Messages>;
}

export type Date3Event = 'change' | 'open' | 'close' | 'select' | 'invalid';

export type Date3Detail = { date: Date | null; range: [Date | null, Date | null] | null; value: string; text?: string };

/** The popup rendered by the view layer while the picker is open. */
export interface PopupView {
    root: HTMLElement;
    /** Rebuilds the current view from the instance's state. */
    render(): void;
    /** Moves focus to the active cell of the current view. */
    focusActive(): void;
    destroy(): void;
}
