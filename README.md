# date3

Date, time and range picker on a plain `<input>`. Zero runtime dependencies, no moment, no third-party requests.

- **Five modes**: `date`, `time`, `datetime`, `range`, `datetime-range`; a digital, dial, clock or seven-segment time picker; preset ranges; two months side by side on wide screens and a bottom sheet on narrow ones.
- **The server gets what it got before**: the original input keeps the stored value, so form posts, `.val()`, `serialize()`, `FormData`, `wire:model` and `x-model` all read the same thing.
- **Drop-in compat** for bootstrap-datepicker, bootstrap-daterangepicker, Eonasdan datetimepicker (v3 and v4) and clockpicker.
- **Every stack**: plain JS, `data-date3` attributes, `<date3-input>`, React, Vue, Alpine, Svelte, Angular, jQuery, Laravel and Livewire.
- **Accessible**: WAI-ARIA date picker dialog, keyboard navigation, localized messages (en, tr, de, fr, es), works in Bootstrap 4 and 5 modals.
- **Agent friendly**: see [skills/date3/SKILL.md](skills/date3/SKILL.md).

![A Stay field with a range from 13 to 16 March 2026, open on a preset sidebar with Long weekend highlighted next to March and April side by side.](docs/images/range-presets.png)

Every image in this README is captured from `examples/showcase.html` with `npm run screenshots`.

## Install

```bash
npm i @ozankurt/date3
```

```js
import { date3 } from '@ozankurt/date3';
import '@ozankurt/date3/css';
import '@ozankurt/date3/themes/bootstrap5'; // optional: bootstrap4, bootstrap5, tailwind

const due = date3('#due', { mode: 'date', format: 'DD.MM.YYYY' }); // one match: the instance; otherwise an array
due.on('change', ({ date, value }) => console.log(date, value));
```

Without a bundler, serve `dist/date3.global.js` and `src/date3.css` from your own domain (no CDN). The script exposes `window.date3`, `window.Date3`, `<date3-input>` and, when jQuery is loaded before it, `$.fn.date3`. It also sets up every `<input data-date3>`, including ones added later:

```html
<link rel="stylesheet" href="/vendor/date3/date3.css">
<script src="/vendor/date3/date3.global.js" defer></script>

<input name="due" data-date3>
<input name="starts_at" data-date3="datetime" data-date3-minute-step="5">
<input name="stay" data-date3='{"mode":"range","min":"2026-01-01"}'>
<date3-input name="ends_at" mode="datetime"></date3-input>
```

With a bundler the auto-init is opt-in: `import { autoInit } from '@ozankurt/date3'; autoInit();` (it returns a stop function). `<date3-input>` registers on `import '@ozankurt/date3/element'` and takes `mode`, `format`, `submit-format`, `min`, `max`, `locale`, `time-ui`, `value`, `name`, `required`, `disabled` and `placeholder`.

### jQuery

```js
import '@ozankurt/date3/jquery'; // installs on window.jQuery; otherwise call the default export with your $

$('#due').date3({ mode: 'date' });
$('#due').date3('setDate', new Date());
$('#due').date3('getDate');   // getters answer for the first element
$('#due').date3('instance');
$('#due').date3('destroy');
```

![An Arrival date field open on a March 2026 calendar with the 13th selected and Today and Clear below.](docs/images/date.png)

## Value model

- date3 turns the original input into `type="hidden"` and inserts a visible display input after it. The original holds the stored value; the display shows `format`.
- The stored value is written in `submitFormat`; without it, in ISO for native `date`, `time` and `datetime-local` inputs, else in `format`. Ranges are `start + separator + end`, or the end goes into `endInput`.
- The `id`, `name` and labels stay on the original. The display gets `<id>__display` and copies the original's classes, so a class selector matches both.
- Writing the original from outside (`el.value = x`, `$(el).val(x)`) re-syncs the display.
- Native inputs are left alone on touch devices (`native: 'auto'`), so the OS picker stays.
- Values and typed text are read in `submitFormat`, then `format`, then ISO (`YYYY-MM-DD`, `YYYY-MM-DDTHH:mm`, the same with a space instead of the `T` as Laravel and MySQL print it, seconds optional, and `HH:mm` in `time` mode). A server value in another format than the stored one is displayed but posted unchanged until the user picks or types; the Laravel component normalises its `value` for that reason.
- A native input's `min` and `max` attributes apply when the `min` and `max` options are unset.
- Typed text is parsed strictly against the formats on blur and Enter. Text that does not parse or breaks a limit stays in the display, fires `invalid` and sets `setCustomValidity` on the display, while the original keeps its previous value. Validate on the server too.
- `parseDate` with a time-only format returns a `Date` on 2000-01-01, and so does `getDate()` in `time` mode.

## Options

| Option | Default | |
|---|---|---|
| `mode` | `date`; `time` or `datetime` on those native inputs | `date`, `time`, `datetime`, `range`, `datetime-range` |
| `format` | `DD.MM.YYYY`, `HH:mm` or `DD.MM.YYYY HH:mm` | display format: `YYYY YY MMMM MMM MM M DD D dddd ddd HH H hh h mm m ss s A a`, `[literal]` |
| `submitFormat` | ISO for native inputs, else `format` | format of the stored value |
| `locale` | `<html lang>`, then `navigator.language` | names and messages |
| `native` | `auto` | `auto` leaves native inputs alone on coarse pointers; `always`, `never` |
| `min`, `max` | | `Date`, or a string in `submitFormat`, `format` or ISO |
| `disabledDates` | | list of dates, or `(d: Date) => boolean` |
| `disabledDaysOfWeek` | | weekdays, 0 is Sunday |
| `enabledHours` | all | hours that can be picked |
| `minuteStep` | `1` | minute increment |
| `timeUi` | `digital` | `digital` columns, `dial` clock face, `clock` (a digital clock with up and down buttons) or `lcd` (the same with seven-segment digits) |
| `separator` | `' - '` | between the two ends of a range |
| `endInput` | | element or selector that stores the range end |
| `ranges` | | presets: `{ 'Last 7 days': [start, end] }` |
| `autoApply` | `true` | `false` adds Apply and Cancel to every mode except `date` |
| `appendTo` | `body` | `body`, `parent` or an element; inside a modal or dialog `body` means the modal |
| `weekStart` | from the locale | 0 is Sunday |
| `opens` | `right` | side the popup extends to: `left`, `right`, `center` |
| `drops` | `auto` | `up`, `down`, `auto` |
| `messages` | | override single UI strings |

Data attributes use the same names: `data-date3-submit-format`, `data-date3-disabled-days-of-week="0,6"`, `data-date3-disabled-dates="2026-01-01,2026-04-23"`. `ranges` needs the JSON form.

With `autoApply: true` every time interaction commits and fires `change`: twice for a dial or digital pick (hour, then minute), once per step on a `clock` or `lcd`. Use `autoApply: false` when one commit matters.

`clock` and `lcd` show one number per part of the format (hours, minutes, seconds when the format has them) and an AM/PM toggle for 12-hour formats; each number is a `spinbutton`. ArrowUp and ArrowDown step by one (minutes by `minuteStep`), PageUp and PageDown by ten minutes or seconds (hours by one), Home and End go to the first and last enabled value, digits type a value as in a native time input, Enter applies, and the wheel over a number steps it. Values wrap around, and hours outside `enabledHours`, `min` and `max` are skipped. A datetime range shows a `clock` or `lcd` per end; a `dial` range uses the digital columns.

![A Departure time field reading 07:45 PM, open on a digital clock with 07 and 45 between small up and down arrows and a PM toggle beside them: `timeUi: 'clock'`.](docs/images/clock.png)

![A Wake-up call field reading 06:30 in the dark scheme, open on blue seven-segment digits 06:30 on a dark panel, unlit segments faint, with up and down arrows: `timeUi: 'lcd'`.](docs/images/lcd.png)

![A Check-in time field with a clock face whose hand points at 14 on the inner ring, and 14:30 underneath: `timeUi: 'dial'`.](docs/images/time-dial.png)

![An Airport pickup field with a March 2026 calendar beside digital hour and minute columns set to 11:45, and Now, Clear, Cancel and Apply below.](docs/images/datetime.png)

![A Turkish field reading 18 Mart 2026, Çarşamba, with Turkish month and weekday names and struck-through weekends.](docs/images/turkish.png)

## Instance and events

```js
d.getDate(); d.setDate(dateOrStringOrNull, { silent: true });
d.getRange(); d.setRange(start, end);
d.parse('24.12.2026');                                        // a Date from submitFormat, format or ISO text, or null; writes nothing
d.open(); d.close(); d.setOptions({ min: new Date() }); d.isDisabled(date); d.destroy();
d.on('change' | 'open' | 'close' | 'select' | 'invalid', fn); // returns an unsubscribe function
Date3.get(el);                                                // ESM; script tag: Date3.Date3.get(el)
```

Every event also fires on the original input as a bubbling `date3:<name>` CustomEvent with `detail: { date, range, value, text? }`. `select` is a day or time picked, before a range is complete or applied. A change also fires native `input` and `change` on the original.

Keyboard: typing works in the display; Alt+ArrowDown moves into the popup; arrows move by day and week, Home and End by week edge, PageUp and PageDown by month (with Shift by year); Escape closes. The `clock` and `lcd` keys are listed above.

## Migrating from the old pickers

Remove the old plugin's script and CSS, then load `date3.global.js` first and the compat script for each old plugin after it. jQuery has to be loaded before both.

```html
<script src="/vendor/jquery.min.js"></script>
<script src="/vendor/date3/date3.global.js"></script>
<script src="/vendor/date3/date3.compat.datepicker.js"></script>
<script src="/vendor/date3/date3.compat.daterangepicker.js"></script>
```

With a bundler: `import '@ozankurt/date3/compat/datepicker'` (registers on `window.jQuery`; for another copy of jQuery call the exported `install($)`). Each layer also exports a jQuery-free function: `datepicker`, `daterangepicker`, `datetimepicker`, `clockpicker`, on script tags `date3Datepicker`, `date3Daterangepicker`, `date3Datetimepicker`, `date3Clockpicker`.

| Layer | Options | Methods / data | Events |
|---|---|---|---|
| `datepicker` (bootstrap-datepicker) | `format`, `autoclose`, `startDate`, `endDate`, `todayHighlight`, `todayBtn`, `clearBtn`, `language`, `weekStart`, `daysOfWeekDisabled`, `datesDisabled`, `container` (`orientation` is accepted and ignored) | `'update'`, `'setDate'`, `'getDate'`, `'setStartDate'`, `'setEndDate'`, `'show'`, `'hide'`, `'destroy'` | `changeDate`, `show`, `hide`, `clearDate` |
| `daterangepicker` | `startDate`, `endDate`, `minDate`, `maxDate`, `singleDatePicker`, `timePicker`, `timePicker24Hour`, `timePickerIncrement`, `autoApply`, `autoUpdateInput`, `ranges`, `opens`, `drops`, `parentEl`, `locale.format`, `locale.separator`, `locale.applyLabel`, `locale.cancelLabel`, `locale.customRangeLabel` | `data('daterangepicker')` with `startDate`, `endDate`, `element`, `container`, `setStartDate`, `setEndDate`, `remove`; constructor callback `(start, end, label)` | `apply.daterangepicker`, `cancel.daterangepicker`, `show.daterangepicker`, `hide.daterangepicker` |
| `datetimepicker` (Eonasdan v3 and v4) | `format`, `pickDate`, `pickTime` (v3), `minDate`, `maxDate`, `defaultDate`, `useCurrent`, `locale` / `language`, `stepping` / `minuteStepping`, `widgetParent` (`icons`, `sideBySide` are accepted and ignored) | `data('DateTimePicker')` with `date()`, `getDate()`, `setDate()`, `minDate()`, `maxDate()`, `show()`, `hide()`, `destroy()` | `dp.change`, `dp.show`, `dp.hide` |
| `clockpicker` | `donetext`, `autoclose`, `twelvehour`, `default`, `placement`, `align`, and date3's own `ui` | `'show'`, `'hide'`, `'remove'` | `change` on the input |

Old moment objects (`startDate`, the callback arguments, `date()`, `e.date`) are real moment objects when the page loads moment, and otherwise small objects with `format`, `toDate`, `isValid`, `valueOf` and `clone`.

Options not in the table are ignored. Known gaps:

- `datepicker`: relative dates such as `startDate: '+1d'` are not supported and the limit is silently dropped, so validate it on the server. Of the `data-date-*` attributes only `data-date-format` is read.
- `daterangepicker`: on apply the order is `hide`, callback, `apply`; the old plugin ran the callback before `hide`.
- `clockpicker`: `placement: 'left' | 'right'` and `align: 'top' | 'bottom'` are ignored. `twelvehour` posts `hh:mmA`, with no space (`09:30PM`). date3 adds `ui: 'dial' | 'digital' | 'clock' | 'lcd'` (default `dial`, also `data-ui`); only the dial completes a pick by itself, so the other UIs ignore `autoclose`, keep the Done button and write only on Done.
- Calendars rendered inline into a `<div>` are not covered.
- Page code that selects the field by class now also matches the display input.

## Frameworks

```jsx
import { Date3Input } from '@ozankurt/date3/react';
<Date3Input name="due" value={due} onChange={(d) => setDue(d.value)} options={{ mode: 'date' }} />
```

```js
import { Date3Input, date3Plugin } from '@ozankurt/date3/vue';
// <Date3Input v-model="due" name="due" :options="{ mode: 'date' }" />
```

```html
<!-- Alpine.plugin(date3Plugin) from '@ozankurt/date3/alpine' -->
<input x-date3="{ mode: 'date' }" x-model="due">
```

```svelte
<script>import { date3 } from '@ozankurt/date3/svelte';</script>
<input name="due" use:date3={{ mode: 'date', value: due, onChange: (d) => (due = d.value) }} />
```

```ts
// Angular: imports: [Date3Directive] from '@ozankurt/date3/angular'
<input [formControl]="due" [date3]="{ mode: 'datetime' }">
```

Models and `value` carry the stored value. Adapters read the input's attributes only on mount; option changes go through `setOptions`. React's controlled mode is one-way: a new `value` is written to the field, but a change the parent does not accept is not reverted.

## Laravel and Livewire

[`ozankurt/laravel-date3`](https://github.com/OzanKurt/laravel-date3) adds `<x-date3>`, `@date3Scripts` served from your own domain, and `date3` / `date3_range` validation rules that read the same format string.

A Livewire morph strips the picker's DOM, so a date3 field needs `wire:ignore`. `<x-date3 wire:model="due">` adds the wrapper itself; a hand-written field needs `wire:ignore`, or `wire:ignore.self` on a wrapper.

## Theming

Themes `bootstrap4`, `bootstrap5` and `tailwind` load after the base CSS. Without one, date3 follows the host's `--color-*` tokens and `color-scheme`; `--date3-surface`, `--date3-content`, `--date3-primary`, `--date3-border`, `--date3-radius` and friends override single values. Classes are `date3__*`.

![A two-month range from 9 to 26 March 2026 in a dark scheme set only through the `--color-*` tokens.](docs/images/dark.png)

## Privacy

No CDN, no external service, no request of any kind from the library. Serve its files from your own domain.

## Development

```bash
npm test          # vitest (jsdom)
npm run typecheck
npm run screenshots  # recapture docs/images/ from the showcase (build first)
npm run build     # tsup, Angular ngc, assets, size report; also refreshes ../laravel-date3/resources/dist if checked out there
```

Examples: build, then open `http://date3.localhost/examples/` (a local vhost whose docroot is the repository root).
