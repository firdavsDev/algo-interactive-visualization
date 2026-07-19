# Animation figures on binary-search.html

## Problem

Following the bubble-sort pilot (`docs/superpowers/specs/2026-07-19-intuition-animation-bubble-sort-design.md`, `docs/superpowers/specs/2026-07-19-bubble-sort-multi-figure-design.md`), this spec brings the same treatment to `algos/binary-search.html`: replace passive prose-only sections with animated figures. Unlike bubble-sort, this page gets two figures, not three — `#complexity` is skipped because a "range halving" visual would be largely redundant with what `#intuition` already shows.

## Scope

`algos/binary-search.html` only. No other explain page is touched. A new isolated file, `viz-binary-search.js`, loaded only by this page — no coupling to `viz-bubble-sort.js`.

## Shared conventions reused as-is (no changes needed)

- `.viz-plate` / `.viz-replay` CSS classes in `explain.css` are already generic (added during the bubble-sort work) and need no modification — both new figures use them directly.
- The `renderFrame(svgEl, frame)` / `WeakMap`-per-SVG caching pattern, and the `createPlayer(svgEl, frames)` autoplay-once-with-replay pattern, are re-implemented inside the new `viz-binary-search.js` file (not imported — each page's engine is self-contained per the existing isolation convention), but follow the exact same shape as `viz-bubble-sort.js`'s versions.
- Bar geometry: same 340×140 viewBox, same padding/gap constants, 7 bars.

## Fixed example data

Sorted array `[2, 5, 8, 12, 16, 23, 38]`, used by both figures.

## `buildSearchFrames(values, target)`

Core frame generator, used by both figures. Simulates the standard iterative binary search (`lo = 0`, `hi = values.length - 1`) and produces a chronological frame list:

1. **Frame 0 (initial):** every bar `state: 'active'`, no `mid` yet — represents "boundaries just set, nothing compared."
2. **Per round**, while `lo <= hi`: push a **compare frame** — `mid = lo + Math.floor((hi - lo) / 2)`, the bar at `mid` gets `state: 'comparing'`, bars outside `[lo, hi]` get `state: 'discarded'`, remaining bars in `[lo, hi]` (excluding `mid`) stay `state: 'active'`. Then:
   - If `values[mid] === target`: push a **found frame** — the `mid` bar becomes `state: 'found'`, everything else keeps its just-computed discarded/active split — and stop (this is the last frame).
   - If `values[mid] < target`: set `lo = mid + 1`, push a **resolve frame** reflecting the new `[lo, hi]` (bars now outside the narrowed range, including the old `mid`, become `'discarded'`; bars still inside stay `'active'`).
   - If `values[mid] > target`: set `hi = mid - 1`, push a **resolve frame** the same way (narrowing from the right).
3. The loop's own `lo <= hi` condition provides natural termination: if narrowing makes `lo > hi`, the loop simply doesn't push another compare frame — the last **resolve frame** pushed already shows every bar `'discarded'`, which is exactly the correct "search exhausted, not found" visual. No separate frame type is needed for the not-found case.

Each compare frame's `holdMs` is 550 (matching bubble-sort's comparing-frame timing); each resolve/found frame's `holdMs` is 750, except the very last frame in the sequence, which gets `holdMs: 1200` (matching bubble-sort's sorted-hold convention).

**Bar color rules** (a new `stateColors`-equivalent in this file, not shared with bubble-sort's, since the state vocabulary differs):
- `active` → `var(--paper-dark)` fill / `var(--ink)` stroke (same as bubble-sort's `default`).
- `comparing` → `var(--paper-dark)` fill / `var(--rust)` stroke, thicker stroke width (same visual language as bubble-sort's `comparing`).
- `discarded` → `var(--paper-dark)` fill / `var(--ink)` stroke, but at reduced opacity (e.g. `0.3`) via the rect's `opacity` attribute — a new visual treatment not present in bubble-sort's figures, needed to show "ruled out of consideration."
- `found` → `var(--mustard)` fill / `var(--ink)` stroke (same as bubble-sort's `sorted`).

## `#intuition` figure

New `viz-plate` containing `<svg id="bs-intuition-svg">` (reusing the id convention from bubble-sort, scoped to this page) plus a `viz-replay` button, inserted as the first child of `#intuition`, before `.i-en`/`.i-uz`. Existing three prose paragraphs trimmed to one short paragraph per language (same trimming approach as the bubble-sort pilot), deferring the mechanical walkthrough to the figure.

Behavior: on load, `buildSearchFrames([2, 5, 8, 12, 16, 23, 38], 16)` (3 rounds, ends in a found frame) plays once automatically via the same `createPlayer` autoplay-once pattern, stops on the found frame, Replay button restarts it. No loop.

## `#how-it-works` figure

New `viz-plate` containing `<svg id="bs-howitworks-svg">`, inserted as the first child of `#how-it-works`, before `.i-en`/`.i-uz`. The existing 7-item `<ol>` in both `.i-en` and `.i-uz` gets `data-step="1"` through `data-step="7"` added to its `<li>`s, in order. Clicking any step (in whichever language list is visible) renders that step's frame and highlights the clicked `<li>` — mirrored across both language lists so the active step survives a language switch, identical interaction model to bubble-sort's `#how-it-works` figure.

**Step-to-frame mapping**, computed from two calls to `buildSearchFrames`:
- `found = buildSearchFrames([2, 5, 8, 12, 16, 23, 38], 16)` → yields exactly 7 frames for this specific array/target (1 initial + 3 rounds × 2 frames each: compare, then resolve-or-found).
- `notFound = buildSearchFrames([2, 5, 8, 12, 16, 23, 38], 17)` → also yields 7 frames for this array/target (1 initial + 3 rounds × 2, the third round's resolve frame being the terminal "exhausted, nothing found" frame since `17` isn't in the array).

Step assignments (indices into `found`/`notFound` as produced above):
1. `found[0]` — initial boundaries, nothing compared yet.
2. `found[1]` — round 1 compare (`mid` on `12`).
3. `found[6]` — the found frame (`mid` on `16`, matches "if equal, return").
4. `found[2]` — round 1 resolve (`12 < 16`, discard left).
5. `found[4]` — round 2 resolve (`23 > 16`, discard right).
6. `found[3]` — round 2 compare (smaller range already in effect, new `mid`).
7. `notFound[6]` — the target-17 run's last frame (`lo > hi`, everything discarded).

Default state on load: step 1's frame rendered, step 1 marked active, matching bubble-sort's `#how-it-works` default.

## Verification

Same as the bubble-sort work: no test framework in this repo. `node --check viz-binary-search.js` for syntax; manual browser checks for: `#intuition` autoplay-once + Replay; all 7 `#how-it-works` steps in both languages with active-state persisting across a language switch; `prefers-reduced-motion` (transitions disabled via the existing shared `.viz-plate rect` media-query rule, no new JS branching needed — same as bubble-sort); mobile width (375px) layout.
