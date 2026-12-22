# date3 design

Date: 2026-12-22. Status: draft, waiting for Ozan's approval.

## Intent

Ozan's projects use several jQuery pickers side by side: bootstrap-datepicker and bootstrap-daterangepicker from SmartAdmin's formplugins, Eonasdan datetimepicker v3 in tardis, and native `type="date"` / `type="time"` / `type="datetime-local"` inputs everywhere else (73 date inputs in epic-portal, 35 in tardis). Each picker looks different, needs moment, and has its own API. date3 replaces all of them with one package: one look, one API, no moment, and compat layers so the old calls keep working without code changes.

date3 is the third package in the family after `@ozankurt/tel3` and `@ozankurt/mask3`, and follows the same rules: zero runtime dependencies, zero third-party requests, a jQuery plugin plus a pure JS entry, framework adapters, and a Laravel package in its own repository.

## Goals

- One core for date, time, datetime and date ranges, attached to an `<input>`.
- Two entry points, as Ozan decided: jQuery `$('#x').date3({...})` and pure JS `date3('#x', {...})`.
- Compat layers for every picker in use, so `$('#x').datepicker({...})`, `$('#x').daterangepicker({...})`, `$('#x').datetimepicker({...})` and `$('#x').clockpicker({...})` work unchanged once the old plugin script is swapped for the date3 compat script.
- The value the server receives does not change when a page switches to date3 (see Value and submission).
- Works in Bootstrap 4 and 5 modals, SmartAdmin, Tailwind, and on mobile.
- Keyboard and screen reader support following the WAI-ARIA date picker dialog pattern.

## Non-goals

- Pixel-perfect copies of the old plugins. Compat covers the options, methods and events the projects use plus the common documented ones (list below), not every option.
- flatpickr, pickadate, jQuery UI datepicker compat: no project uses them.
- Calendars other than Gregorian, time zones beyond the browser's local zone.
- Recurring dates, a scheduler, a full calendar view.

## Anti-goals

- Loading anything from a CDN, or depending on moment at runtime.
- A compat layer that silently changes what gets posted (for example ISO instead of `15-03-2026`): that breaks the server without an error.
- One fork of the core per compat layer.

## Constraints

- Same hard rules as tel3 and mask3: no runtime dependencies in the published JS, no third-party requests, every DOM listener removable by `destroy()`, public events dispatched as `date3:<name>` on the input.
- New UI strings in all five locales (en, tr, de, fr, es). Month and weekday names come from `Intl.DateTimeFormat`; first day of week from `Intl.Locale#weekInfo` (or `getWeekInfo()`), falling back to a per-locale table.
- EpicAlgorithms code is not copied into date3. Only the third-party libraries those projects load were inspected.
- Size budget: one core global build with every mode, target about 25 KB gzip, measured by the size report after each task (my call: the builder check judged 16 KB unrealistic for ranges, two time UIs, parsing and ARIA, and splitting modes into add-ons would complicate every script tag). Each compat layer at most 2 KB gzip.

## Approaches

- **A. One core on top of the input, compat layers as thin translators (picked).** The core handles writing the value, the calendar and clock popups, ranges, keyboard and validation. Each compat layer is a small file that maps old option, method and event names to date3's and translates moment or bootstrap-datepicker format strings. Compat layers are separate imports and separate script files. A bug is fixed in one place; layers are cheap to test. The cost is that only the covered options behave like the old plugins.
- **B. A full clone of each old plugin.** Highest fidelity, but four pickers to maintain, which defeats the point of one package.
- **C. Only the browser's native picker** (`showPicker()` plus styling). No ranges, no clock dial, no consistent look. Dropped.

Ozan picked A on 2026-12-22.

## Decided

### Modes

`mode: 'date' | 'time' | 'datetime' | 'range' | 'datetime-range'`, default `'date'`.

- Date view: month grid, with month and year views reached from the header.
- Time view: `timeUi: 'dial' | 'digital'`. Dial is the clockpicker-style face (hours, then minutes); digital is scrollable columns (hours, minutes, optional seconds, AM/PM when the format has `A`). `minuteStep` (default 1).
- Range: two months side by side on wide screens, one on narrow. `ranges` option for presets ("Today", "Last 7 days", ...), matching daterangepicker's `ranges`.

### Entry points

```js
date3('#x', { mode: 'date', format: 'DD.MM.YYYY' }); // returns the instance (or an array for a multi-match selector)
$('#x').date3({ mode: 'date' });                    // jQuery plugin, returns the jQuery set
$('#x').date3('setDate', new Date());                // method call, like tel3's jQuery adapter
```

Instance methods: `getDate()`, `setDate(date | string | null)`, `getRange()`, `setRange(start, end)`, `open()`, `close()`, `setOptions(partial)`, `destroy()`. Events: `change`, `open`, `close`, `select` (a day clicked before a range is complete), `invalid`.

### Format language

The core uses moment-style tokens (`YYYY YY MM M DD D HH H hh h mm ss A a`, plus `MMM MMMM ddd dddd` rendered through `Intl`), since most of the projects already write formats this way. The bootstrap-datepicker compat layer translates its own tokens (`dd mm yyyy` and so on).

### Value and submission

The original input always holds the value the server expects, so `input.value`, `$(el).val()`, `serialize()`, `new FormData()`, `wire:model` and `x-model` all read the same thing a plain form post sends. date3 hides the original input and inserts a visible display input next to it that shows `format` (my call, after the builder check: a `formdata` listener alone would leave AJAX and model bindings reading the display format). Labels, `id` targeting and validation messages keep pointing at the original; date3 moves focus to the display input and mirrors `disabled`, `readonly`, `required` and `placeholder`. Writing `input.value` from outside and firing `change` (or calling `setDate`) updates the display.

- Text input: the stored value is the display format, as the old plugins did (`15-03-2026`), unless `submitFormat` says otherwise.
- Native input (`type="date"`, `time` or `datetime-local`): the stored value stays ISO (`YYYY-MM-DD`, `HH:mm`, `YYYY-MM-DDTHH:mm`), because that is what servers already parse. `native: 'auto' | 'always' | 'never'`, default `'auto'`: on a coarse pointer (phones) the native input and the OS picker stay as they are and date3 does nothing.
- `submitFormat` overrides the stored format in either case. Ranges store `start + separator + end` (default separator ` - `, as daterangepicker), or write the end into a second input via `endInput`.

### Adoption

Pages opt in per input: an explicit call, or `data-date3` (options read from `data-date3-*` attributes, like mask3's dataset support) picked up by the auto-init script, which also watches for inputs added later (AJAX, Livewire). There is no global switch that upgrades every native date input on a page. Migrating epic-portal, tardis and the starter is separate work, not part of building date3 (my call).

### Typing

Free typing is allowed and parsed against `format` on blur and Enter; an unparsable value fires `invalid` and is kept as typed (never silently cleared). If mask3 is attached to the same input, date3 does not fight it: it reads the value on `change` like any other source.

### Constraints and validation

`min`, `max`, `disabledDates` (array or function), `disabledDaysOfWeek`, `enabledHours`. Disabled days cannot be picked or typed. A required empty input or an out-of-range typed value sets `setCustomValidity` with a localized message, so native form validation and the families' validation mode both see it.

### Popup and placement

Anchored under the input, flips above when there is no room, closes on outside click, Escape and Tab out. `appendTo: 'body' | 'parent' | Element` with the same modal handling tel3 needed (focus trap compatibility with Bootstrap 4/5 modals). On narrow screens the popup becomes a bottom sheet. tel3's `src/render/position.ts` logic is the model; copied, not imported, since packages do not depend on each other.

### Theming

CSS custom properties `--d3-*`, fed by the host's `--color-*` tokens like tel3. Themes: `bootstrap4.css`, `bootstrap5.css`, `tailwind.css`. Class prefix `date3__*`.

### Compat layers

What the projects actually call today (grep on 2026-12-22): only tardis, four `$('#id').datetimepicker({...})` calls in `public/assets/custom.js` on ids that no view renders any more; no `.input-group.date` wrappers, `.input-daterange` pairs, `data-provide="datepicker"`, `#reportrange` triggers or inline calendars. So compat layers attach to inputs. When the target is not an input (a wrapper or a button, as the old docs show), the layer uses the first input inside it as the value and the target as the anchor; a target with no input gets a hidden input and only the callbacks and events (my call). Inline calendars rendered into a `<div>` are not covered.

Each is `date3/compat/<name>` (ESM) and `date3.compat.<name>.js` (script tag), registers the old jQuery plugin name and a pure JS function of the same shape. Coverage:

| Layer | Options | Methods / data | Events |
|---|---|---|---|
| `datepicker` (bootstrap-datepicker) | `format`, `autoclose`, `startDate`, `endDate`, `todayHighlight`, `todayBtn`, `clearBtn`, `language`, `weekStart`, `daysOfWeekDisabled`, `datesDisabled`, `orientation`, `container` | `'update'`, `'setDate'`, `'getDate'`, `'setStartDate'`, `'setEndDate'`, `'show'`, `'hide'`, `'destroy'` | `changeDate`, `show`, `hide`, `clearDate` |
| `daterangepicker` | `startDate`, `endDate`, `minDate`, `maxDate`, `singleDatePicker`, `timePicker`, `timePicker24Hour`, `timePickerIncrement`, `autoApply`, `autoUpdateInput`, `ranges`, `opens`, `drops`, `parentEl`, `locale.format`, `locale.separator`, `locale.applyLabel`, `locale.cancelLabel` | `data('daterangepicker')` with `startDate`, `endDate`, `setStartDate`, `setEndDate`, `remove`; constructor callback `(start, end, label)` | `apply.daterangepicker`, `cancel.daterangepicker`, `show.daterangepicker`, `hide.daterangepicker` |
| `datetimepicker` (Eonasdan v3 and v4) | `format`, `pickDate`, `pickTime` (v3), `minDate`, `maxDate`, `defaultDate`, `useCurrent`, `icons` (accepted, ignored), `locale` / `language`, `sideBySide`, `stepping`, `widgetParent` | `data('DateTimePicker')` with `date()`, `minDate()`, `maxDate()`, `show()`, `hide()`, `destroy()` | `dp.change`, `dp.show`, `dp.hide` |
| `clockpicker` | `donetext`, `autoclose`, `twelvehour`, `default`, `placement`, `align` | `'show'`, `'hide'`, `'remove'` | `change` on the input |

Where the old API hands out moment objects (daterangepicker's `startDate`, its callback, Eonasdan's `date()` and `dp.change` `e.date`), the layer returns a moment object when `window.moment` exists, and otherwise a small object with `format(fmt)`, `toDate()`, `isValid()`, `valueOf()`. This keeps `start.format('DD-MM-YYYY')` working on pages that already load moment and on pages that drop it.

### Framework adapters and element

Same set as mask3 and tel3: React, Vue, Svelte, Alpine, Angular, jQuery, and a `<date3-input>` custom element. Adapters own the `<input>` inside their container.

### Laravel package

`ozankurt/laravel-date3`, in its own repository (`OzanKurt/laravel-date3`, sibling checkout `../laravel-date3`), namespace `OzanKurt\Date3`:

- `<x-date3 name="..." mode="..." format="..." />` Blade component, old input escaped like the fixed tel3 component.
- A `date3` validation rule that reads the same format string and converts it to a PHP format (`date3:DD.MM.YYYY`), plus `date3_range`.
- Assets in `resources/dist`, written by the JS build like the other two packages.

## Build order

My call, so each step ends with something usable:

1. Core: date and range modes, value model, popup, keyboard, themes, `date3()` and the jQuery plugin.
2. `datepicker` and `daterangepicker` compat layers.
3. Time, datetime and datetime-range modes (dial and digital), then the `datetimepicker` and `clockpicker` layers.
4. `<date3-input>`, auto-init and framework adapters.
5. Laravel package and the examples page.

## Left to the builder

- Internal module layout, test file split, and the exact parse algorithm.
- Animation details and exact sizes within the themes.
- Which dial interaction (drag vs click) is primary on touch, as long as both work.
- The per-locale first-day-of-week fallback table.
- Examples page layout under `examples/`, served at `http://date3.localhost/examples/` (a Laragon vhost to add; Ozan restarts Apache).
