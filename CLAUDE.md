# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Static, no-build, vanilla HTML/CSS/JS bilingual (EN/UZ) algorithm visualization site ("The Algorithm Field Guide"). No package.json, no bundler, no framework — do not introduce one unless explicitly asked.

## Verification (no test/lint/CI exists)

There is no `npm test`, no linter, no CI. Verify changes by:
- `node --check <file>.js` — syntax check only
- Serving the folder (`python3 -m http.server`) and checking the page/console/interactions manually in a browser

Don't invent build or test scripts that don't exist.

## Two independent i18n mechanisms — don't conflate them

- **Main page (`index.html` + `app.js`):** per-key translation. Elements carry `data-i18n="key"` and look up `I18N[lang][key]` (defined in `translations.js`, which must load before `app.js`). Use `data-i18n-html` when the value contains markup (sets `.innerHTML` instead of `.textContent`). Button labels are matched by ID suffix instead (`button[id$="-play"]`, `-step`, `-reset`, `-shuffle`) — a new control must use one of these suffixes or it won't translate. Technical vocabulary (array, pointer, queue, swap, etc.) stays in English in both languages — intentional, not a missing translation.
- **Explain pages (`algos/*.html` + `explain.js`):** whole-block translation. Each section has sibling `.i-en` / `.i-uz` divs with full duplicated content; CSS shows/hides them based on a `lang-en`/`lang-uz` class on `<body>`.

## Shared localStorage contract

`app.js` and `explain.js` each independently read/write the same keys — keep them in sync when changing this:
- `afg-lang`: `"en"` / `"uz"` (default `en`)
- `afg-theme`: `"dark"` / `"light"` (default light). Applied pre-paint by an identical inline `<head>` script on every page (before the stylesheet links) — keep that snippet in sync too.
- `afg-progress`: JSON object `{ "<algo-slug>": true }`. Written by `explain.js` on each visited `algos/*.html` (path-guarded — it must not record on other pages loading explain.js), read by `app.js` to show "studied" badges on the index. Parse defensively: corrupt values fall back to `{}`.

Both wrap every read/write in try/catch (localStorage can be unavailable). Preserve this pattern in any new code touching these keys.

## Specimen sections (index.html)

Adding/editing a specimen must follow the existing DOM shape exactly, since `app.js` wires elements by literal ID (not scoped lookup):
`.specimen > .wrap > (.specimen-tag, h2, p.desc, .btn.learn-more) + .plate > .plate-inner > .viz-code-grid (svg#<prefix>-svg + .code-col > pre#<prefix>-code)`, then `.controls` (`#<prefix>-play/-step/-reset/-shuffle`, `#<prefix>-speed`), then `.readout`, then `.practice`.

- Pseudocode lines are pre-rendered as `<div class="cl" data-l="N">`; wrapped/continuation lines use a `b` suffix (`data-l="6b"`) — `highlightCode()` strips the `b` so both lines highlight together.
- Every element uses a short 2-letter algorithm ID prefix (e.g. `bs-` for bubble sort) — required, not just a convention, since `app.js` looks elements up by that exact ID.

## Explain pages (algos/*.html)

Fixed section order/IDs, don't reorder: `explain-header → #intuition → #how-it-works → #complexity → #mistakes → #when-to-use → #leetcode → #quiz → nav.pn-nav`. The `#leetcode` section ends in a Python solution with English-only code comments. `nav.pn-nav` is a non-wrapping 01→09 prev/next chain. Loads `../css/styles.css`, `../css/explain.css`, `../js/explain.js`, `../js/viz-common.js`, and its own `../js/viz/viz-<name>.js` — no `app.js`, no `translations.js`.

## Other root pages

`cheatsheet.html` is a root-level page that reuses the explain-page whole-block i18n mechanism (`.i-en`/`.i-uz` + `lang-en`/`lang-uz` body class) and loads `js/explain.js` standalone — explain.js only records `afg-progress` on `algos/*.html` paths, so this page never pollutes progress.

`404.html` and `500.html` are fully self-contained (inline styles/scripts, no shared css/js) because GitHub Pages serves 404.html at arbitrary URL depths where relative paths break; their home links default to `/` (local dev) and an inline script rewrites them to the project-page root `/algo-interactive-visualization/` on `*.github.io`. 500.html is decorative only — static hosting never serves it automatically.

## Commits

Strict Conventional Commits (`feat:`, `fix:`, `docs:`), lowercase type, imperative mood, one focused commit per unit of work (e.g. one commit per new explanation page).

## Deploy

GitHub Pages from repo root, no build pipeline — `index.html` is served as-is.

## Further reading

`docs/superpowers/specs/` and `docs/superpowers/plans/` contain design docs and implementation plans for past features (explanation pages, TOC micro-interactions) with more detail than belongs here.
