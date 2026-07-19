# Multiple animation figures on bubble-sort.html

## Problem

`algos/bubble-sort.html` currently has one animated figure, in `#intuition` (see `docs/superpowers/specs/2026-07-19-intuition-animation-bubble-sort-design.md`, implemented). Two other sections on the same page are still prose/list-only despite being highly mechanical and well-suited to a visual: `#how-it-works` (a 6-step numbered walkthrough) and `#complexity` (an O(n²) claim justified only in words). This spec adds one figure to each.

## Scope

`algos/bubble-sort.html` only. No other explain page is touched.

## Shared refactor: multi-SVG rendering

`viz-bubble-sort.js` currently caches rendered `<rect>` elements in a single closure-scoped object (`cache = { svg, rects }`), which only supports one SVG at a time — a second `renderFrame` call against a different SVG element would wipe and reuse the first figure's rects. Since this page will now hold three independent SVGs, `renderFrame`'s cache must become a `WeakMap` keyed by the SVG element, so each figure keeps its own independent set of `<rect>` nodes across repeated calls.

`explain.css`'s `.intuition-viz` rule (the bordered plate look) becomes a shared `.viz-plate` class. All three figure containers use `.viz-plate`; `.intuition-viz` as a class name is retired in favor of `.viz-plate` applied directly (or `.viz-plate` plus a figure-specific id where unique sizing is ever needed — none is needed today, all three figures share the same 340×140 viewBox and 140px plate height).

## `#how-it-works` figure

**Reuses, does not duplicate, `buildBubbleSortFrames`.** The existing 6-item `<ol>` (both `.i-en` and `.i-uz` copies) already narrates one full first-and-second pass of the same `[5, 3, 8, 1, 7, 2, 6]` array used by `#intuition`. Rather than a second frame generator, this figure picks 6 specific frames out of the *same* `buildBubbleSortFrames([5, 3, 8, 1, 7, 2, 6])` output, one per list step, via predicates over that array (not hardcoded indices, so the mapping stays correct even if the generator's internals change):

1. **Step 1** ("comparing the first two elements") → `frames[0]`, always the first comparing frame.
2. **Step 2** ("if left > right, swap") → the first frame in the array containing any bar with `state === 'swapping'`.
3. **Step 3** ("move to the next pair... that's a pass") → the frame immediately before the first frame that contains any `'sorted'` bar (i.e. the last frame still belonging to pass 1).
4. **Step 4** ("largest value pushed to the last position") → the first frame in the array containing a `'sorted'` bar (pass 2's first comparison, with the newly settled bar already mustard).
5. **Step 5** ("shrink the range, skip the last element") → the last frame that contains exactly one `'sorted'` bar (end of pass 2, right before a second bar becomes sorted — visually shows the settled bar sitting untouched beyond the active comparing pair).
6. **Step 6** ("repeat until fully sorted") → the last frame in the array (every bar `'sorted'`).

**Markup:** each `<li>` in both language `<ol>` elements gets a `data-step="1"`..`data-step="6"` attribute (same number in both languages, same position). A new `<div class="viz-plate">` containing `<svg id="bs-howitworks-svg">` is inserted as the first child of `#how-it-works`, before `.i-en`.

**Interaction:** clicking any `data-step` `<li>` (in whichever language list is currently visible) calls `renderFrame(svgEl, stepFrames[step - 1])` and marks that step "active." Because both language `<ol>`s exist in the DOM simultaneously (only one shown via CSS), the active-state update must apply to *both* language copies' matching `data-step` element, not just the one clicked — so the correct step still reads as active if the user switches language afterward. No frame reuse required between languages: the visualization itself has no text, only the `<li>` highlighting differs per visible list.

**Default state on load:** step 1's frame is rendered and step 1's `<li>` (in both language lists) is marked active before any click.

**Styling:** `data-step` list items get `cursor: pointer`, a hover background (`var(--paper-dark)`, matching `.quiz-q:hover`'s existing pattern), and an `.active` state using the same `var(--paper-dark)` background so the currently-shown step is visually distinguishable at rest.

## `#complexity` figure

**New frame generator, `buildComplexityFrames()`**, independent of `buildBubbleSortFrames` — this figure visualizes comparison *counts* per pass, not array values. It produces 6 bars, one per pass of the 7-element example (`id` 0-5, fixed `position` = `id`, values `[6, 5, 4, 3, 2, 1]` — the number of comparisons each pass performs), revealed left to right one at a time: frame *k* has bars `0..k` set to their real value and `state: 'sorted'` (mustard, "settled"), and bars `k+1..5` set to `value: 0` and `state: 'default'` (flat, not yet revealed). `renderFrame` needs no changes to support this — it already treats `frame.bars[i].value` as the live source of a bar's height on every call, so a bar's value is free to change between frames (unlike the sorting figure, where value is fixed per `id` and only `position`/`state` change). Each reveal frame's `holdMs` is 650; the final (all six revealed) frame's `holdMs` is 1200, matching `#intuition`'s existing sorted-hold convention. This is a single-pass sequence — same "play once, stop, replay on click" behavior as `#intuition`, not an infinite loop.

**Markup:** a `<div class="viz-plate">` containing `<svg id="bs-complexity-svg">` plus its own `<button type="button" class="viz-replay" id="bs-complexity-replay">↺ Replay</button>`, inserted as the first child of `#complexity`, before `.i-en`. No change to the existing complexity prose — the figure sits above it, backing up the "n passes of up to n comparisons... n² work" claim already written there.

**Playback:** uses the same `createPlayer(svgEl, frames)` helper `#intuition` already uses (autoplay once on `DOMContentLoaded`, `Replay` button re-invokes `.play()`). No loop, no reduced-motion special-casing needed beyond the existing CSS `prefers-reduced-motion` rule that already disables `.viz-plate rect` transitions site-wide.

## Verification

Same constraints as the original pilot spec: no test framework in this repo. Verify with `node --check viz-bubble-sort.js` for syntax, and manual browser checks:
- `#intuition`'s existing figure still works exactly as before (regression check on the `WeakMap` cache refactor).
- `#how-it-works`: clicking each of the 6 steps (in both languages) renders the correct frame and updates the active highlight; default step 1 shown on load; switching language mid-way preserves the active step.
- `#complexity`: autoplays once through the 6-bar staircase reveal on load, stops (no loop), Replay button restarts it.
- Mobile width (375px) and `prefers-reduced-motion` behave the same way for the two new figures as they already do for `#intuition`.
