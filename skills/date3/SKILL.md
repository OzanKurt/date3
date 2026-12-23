---
name: date3
description: Use when adding or replacing a date, time, datetime or date range picker with @ozankurt/date3 or ozankurt/laravel-date3 - in plain JS, data attributes, React, Vue, Alpine, Svelte, Angular, jQuery, Laravel Blade or Livewire - or when migrating from bootstrap-datepicker, bootstrap-daterangepicker, Eonasdan datetimepicker or clockpicker, or validating such values on the server.
---

# date3

A picker on a plain `<input>`. Pick the shortest form that does the job.

## Decide

| Need | Use |
|---|---|
| Server-rendered page, Blade, Livewire, no build | `<input data-date3="...">` + `@date3Scripts` (or `date3.global.js` + `date3.css`) |
| JS app | `date3(el, options)`, `autoInit()`, or the framework adapter |
| Markup only | `<date3-input mode="datetime">` |
| Page already calls `.datepicker()`, `.daterangepicker()`, `.datetimepicker()`, `.clockpicker()` | swap the old script for `date3.global.js` then `date3.compat.<name>.js`; keep the calls |
| Server rule | `date3:DD.MM.YYYY`, `date3_range:DD.MM.YYYY` |

## Options that matter

- `mode`: `date` (default), `time`, `datetime`, `range`, `datetime-range`.
- `format` is what the user sees; `submitFormat` is what gets posted. Tokens are moment-style (`DD.MM.YYYY HH:mm`), not PHP or bootstrap-datepicker style.
- `min`, `max`, `disabledDates` (list or function), `disabledDaysOfWeek`, `enabledHours`, `minuteStep`.
- `timeUi: 'digital' | 'dial' | 'clock' | 'lcd'` (`clock`: digital clock with up and down buttons, a spinbutton per unit; `lcd`: the same with seven-segment digits; keys: arrows step, PageUp/PageDown by ten minutes, Home/End, digits, Enter applies, wheel steps), `ranges` (presets), `endInput`, `separator`, `autoApply`, `native`, `opens`, `drops`, `appendTo`, `locale`, `weekStart`, `messages`.

In HTML: `data-date3="range" data-date3-min="2026-01-01"`, or JSON in `data-date3` (needed for `ranges`).

## Values

- The original input becomes `type="hidden"` and holds the stored value; the visible input is `<id>__display`. Read and write the original: `el.value`, `$(el).val()`, `wire:model`, `x-model`.
- Stored format: `submitFormat`, else ISO for `type="date" | "time" | "datetime-local"`, else `format`. The server rule must use that same format.
- `getDate()` / `getRange()` give `Date` objects; in `time` mode the day is 2000-01-01.

## Gotchas

- `native: 'auto'` does nothing on touch devices for native inputs; use `native: 'always'` to force the picker.
- A dial or digital time interaction fires `change` twice, a clock or lcd once per step; set `autoApply: false` for one commit.
- The display copies the original's classes: a class selector matches both.
- Invalid typed text blocks a normal submit through `setCustomValidity`, but the original still holds the previous value. Always validate on the server.
- Livewire: the field needs `wire:ignore` (`<x-date3 wire:model>` adds it). Fields written by hand must add it.
- Adapters read input attributes only on mount. React `value` is one-way: a rejected change is not reverted.
- Compat gaps: datepicker relative dates (`+1d`) silently drop the limit, other `data-date-*` than `data-date-format` are ignored; daterangepicker fires `hide`, callback, `apply` (old: callback first); clockpicker `placement: left/right` and `align: top/bottom` are ignored, `twelvehour` posts `hh:mmA` without a space; its date3-only `ui: 'digital' | 'clock' | 'lcd'` (or `data-ui`) ignores `autoclose` and keeps Done.
- Script order: jQuery, `date3.global.js`, then the compat scripts.
- Do not load date3 from a CDN; serve it from the app (KVKK/GDPR).

## Laravel

```blade
@date3Scripts
<x-date3 name="birthday" format="DD.MM.YYYY" class="form-control" required />
<x-date3 name="stay" mode="range" wire:model="stay" />
```

```php
$request->validate(['birthday' => ['required', 'date3:DD.MM.YYYY'], 'stay' => ['required', 'date3_range:DD.MM.YYYY']]);
```

- `:value="$model->due_at"` takes a model date; it and server strings in ISO are printed in the stored format, so the rule passes an unedited form.
- `@date3Scripts('bootstrap5', ['datepicker'])` prints blocking tags when a compat layer is listed: place it after jQuery and before inline old-plugin calls.
