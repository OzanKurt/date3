# AGENTS.md

Guide for coding agents and contributors working on this repository.

Users of the library want [skills/date3/SKILL.md](skills/date3/SKILL.md) instead.

## What this is

`@ozankurt/date3`: a date, time and range picker with zero runtime dependencies and zero third-party requests, plus `ozankurt/laravel-date3` in its own repository (`OzanKurt/laravel-date3`, checked out next to this one as `../laravel-date3`). Sibling of `@ozankurt/tel3` and `@ozankurt/mask3`. The design is in `docs/superpowers/specs/`, the plan in `docs/superpowers/plans/`.

## Hard rules

- **Zero runtime dependencies** in the published package; nothing loads from a CDN or calls an external service.
- **No moment at runtime.** Compat layers use `window.moment` only if the page already has it.
- Every DOM listener goes through the instance's `listen()` so `destroy()` removes it; open-only listeners go into `openCleanups`.
- Public events go through `emit(name, detail)`, which also dispatches a bubbling `CustomEvent('date3:<name>')` on the original input.
- CSS classes `date3__*`, custom properties `--d3-*` fed by host `--color-*` tokens.
- UI strings in all five locales: en, tr, de, fr, es.
- **PHP namespace is `OzanKurt\Date3`** (capital K).
- EpicAlgorithms code is never copied in. tel3's `src/render/position.ts` may be copied (same author, open source).
- Size: core global build about 25 KB gzip, each compat build at most 2 KB gzip; `npm run build` prints the size report.
- Code comments and Git content in English. No AI attribution in commits. Imperative commit subjects under 72 characters.

## Map

| Path | What |
|---|---|
| `src/core/format.ts` | format tokens, `formatDate`, strict `parseDate` |
| `src/index.ts` | public entry |
| `src/core/Date3.ts` | the instance: value model, typing, validation, events |
| `src/render/` | popup, views (days, months, digital and dial time), presets, placement |
| `src/compat/` | the four old plugin APIs on top of date3 |
| `src/frameworks/`, `src/element.ts`, `src/auto.ts` | adapters, `<date3-input>`, `data-date3` auto-init |
| `src/global*.ts` | script-tag builds |
| `src/date3.css`, `src/themes/` | styles |
| `scripts/` | Angular build, asset copy, dist check, size report |
| `examples/` | manual check pages |

## Conventions

- Adapters create and own the `<input>` inside a container they render (React, Vue).
- New options: `Date3Options` (`src/types.ts`) with a one-line doc, a default in `DEFAULTS`, `src/dataset.ts` if it is a string or list, the README options table, and the compat mapping if an old plugin has an equivalent.

## Commands

```bash
npm test                 # vitest (jsdom)
npx tsc --noEmit -p .    # typecheck
npm run build            # tsup, assets, size report; refreshes ../laravel-date3/resources/dist when that checkout exists
```

Browser checks: run `npm run build`, then `http://date3.localhost/examples/` (Laragon vhost, docroot is the repo root); do not start an ad-hoc dev server.

On Windows run PHP as `php.exe` from Git Bash.
