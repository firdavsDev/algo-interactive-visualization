# Bubble Sort Multi-Figure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two more animated figures to `algos/bubble-sort.html` — a click-through step viewer in `#how-it-works` and an autoplaying comparison-count staircase in `#complexity` — alongside the existing `#intuition` figure.

**Architecture:** Extend the existing `viz-bubble-sort.js` (already shared by `#intuition`) rather than creating new files. `#how-it-works` reuses `buildBubbleSortFrames`'s output by selecting 6 frames from it via predicate. `#complexity` gets its own small frame generator but reuses the existing generic `renderFrame`/`createPlayer` primitives. The existing single-SVG rect cache is generalized to support three independent SVGs on one page.

**Tech Stack:** Same as the existing file — vanilla JS, inline SVG, plain CSS. No new files, no dependencies.

## Global Constraints

- All changes stay inside `viz-bubble-sort.js`, `algos/bubble-sort.html`, and `explain.css` — no other explain page is touched.
- No test framework exists in this repo. Verify JS syntax with `node --check viz-bubble-sort.js`; verify behavior by serving the repo and checking in a browser.
- Commit once per task, Conventional Commits format, lowercase type, imperative mood.
- Preserve all existing `#intuition` behavior exactly (autoplay once on load, Replay button, `prefers-reduced-motion` disables bar transitions) — this is a regression risk from the cache refactor in Task 1.

---

### Task 1: Generalize the rect cache to support multiple SVGs; rename the shared plate class

**Files:**
- Modify: `viz-bubble-sort.js:70-82` (the `cache` variable and `renderFrame`)
- Modify: `explain.css:56-66` (the `.intuition-viz` rule block)
- Modify: `algos/bubble-sort.html:33` (the existing `<div class="intuition-viz">`)

**Interfaces (produced by this task, consumed by Tasks 2 & 3):**
- `renderFrame(svgEl, frame)` keeps its exact same signature and behavior, but can now be called with different `svgEl` values across the page without one figure's render calls clearing another's bars.
- CSS class `.viz-plate` replaces `.intuition-viz` as the shared figure-container look (bordered plate, 140px tall) — usable by any figure's wrapper `<div>` going forward.

**Step 1: Replace the single-svg cache with a `WeakMap`**

In `viz-bubble-sort.js`, replace `var cache = { svg: null, rects: null };` with `var rectCaches = new WeakMap();`. Rewrite `renderFrame` so that instead of checking `cache.svg !== svgEl`, it does: look up `rectCaches.get(svgEl)`; if absent (this SVG hasn't been rendered before), clear the SVG's children, create one `<rect>` per bar in `frame.bars`, build a plain object mapping each bar's `id` to its `<rect>` element, and store that object in `rectCaches` under `svgEl` via `rectCaches.set(svgEl, thatObject)`. Then use the retrieved (or newly created) rects object for the rest of the function exactly as the old `cache.rects` was used — looking up each bar's rect by `bar.id` and updating its `x`/`y`/`width`/`height`/`fill`/`stroke`/`stroke-width` attributes.

**Step 2: Rename the CSS class**

In `explain.css`, rename the `.intuition-viz` selector (and its `.intuition-viz svg` / `.intuition-viz rect` descendant selectors) to `.viz-plate` / `.viz-plate svg` / `.viz-plate rect`. Also update the `@media (prefers-reduced-motion: reduce)` block's `.intuition-viz rect` selector to `.viz-plate rect`. No property values change — this is a pure rename.

**Step 3: Update the HTML class attribute**

In `algos/bubble-sort.html`, change `<div class="intuition-viz">` (the `#intuition` section's figure wrapper) to `<div class="viz-plate">`.

- [ ] **Step 1:** Refactor `renderFrame`'s cache to a `WeakMap` as specified.
- [ ] **Step 2:** Rename `.intuition-viz` to `.viz-plate` in `explain.css` as specified.
- [ ] **Step 3:** Update the HTML class attribute as specified.
- [ ] **Step 4: Syntax check**

  Run: `node --check viz-bubble-sort.js`
  Expected: no output, exit code 0.

- [ ] **Step 5: Browser regression check**

  Serve the repo (`python3 -m http.server`), open `algos/bubble-sort.html`, and confirm the `#intuition` figure still autoplays once on load, the bars still swap/settle correctly, and clicking its `↺ Replay` button still restarts it. This must behave identically to before this task — only the CSS class name and internal cache implementation changed.

- [ ] **Step 6: Commit**

  Stage `viz-bubble-sort.js`, `explain.css`, `algos/bubble-sort.html` and commit with message `refactor: support multiple independent SVG figures in viz-bubble-sort.js`.

---

### Task 2: `#how-it-works` click-through step figure

**Files:**
- Modify: `viz-bubble-sort.js` (add a frame-selection function and new wiring, near the existing wiring block)
- Modify: `algos/bubble-sort.html:47-70` (the `#how-it-works` section)
- Modify: `explain.css` (add step-list interaction styles)

**Interfaces (consumed from Task 1):**
- Uses `buildBubbleSortFrames` and `renderFrame` exactly as already defined — no changes to either function's signature.

**Step 1: Write `selectHowItWorksFrames(frames)` in `viz-bubble-sort.js`**

Given the full frame array from `buildBubbleSortFrames`, return a new array of exactly 6 frames, computed as follows (each a direct reference into the input array, no copying needed):
1. `frames[0]` — always the first frame (first comparing pair).
2. The first frame in the array where at least one bar has `state === 'swapping'`.
3. Let `firstSortedIndex` be the index of the first frame in the array where at least one bar has `state === 'sorted'`. Use `frames[firstSortedIndex - 1]` (the last frame before any bar became sorted).
4. `frames[firstSortedIndex]` itself (the first frame with a sorted bar).
5. Let `secondSortedIndex` be the index of the first frame, searching from `firstSortedIndex` onward, where the *count* of bars with `state === 'sorted'` is 2 or more. Use `frames[secondSortedIndex - 1]`.
6. `frames[frames.length - 1]` — the last frame (every bar sorted).

Return these 6 frames as an array in this order (step 1 at index 0, ..., step 6 at index 5).

**Step 2: Add the SVG container to the HTML**

In `algos/bubble-sort.html`, inside `<section class="explain-section" id="how-it-works">`, insert as the first child (before `.i-en`): a `<div class="viz-plate">` containing `<svg id="bs-howitworks-svg" viewBox="0 0 340 140" role="img" aria-label="Bubble sort step viewer — click a step below to see it"></svg>`.

**Step 3: Add `data-step` attributes to both language lists**

In both the `.i-en` and `.i-uz` `<ol>` elements inside `#how-it-works`, add `data-step="1"` through `data-step="6"` to each `<li>` in order (first `<li>` gets `data-step="1"`, ..., sixth gets `data-step="6"`), for both languages.

**Step 4: Add click wiring and default state in `viz-bubble-sort.js`**

Inside the existing `DOMContentLoaded` handler (after the `#intuition` wiring already there), add: look up `document.getElementById('bs-howitworks-svg')`. If present:
1. Build `var howItWorksFrames = buildBubbleSortFrames([5, 3, 8, 1, 7, 2, 6]);` (a fresh call — cheap, and keeps this figure independent of `#intuition`'s own frame array/timers) then `var stepFrames = selectHowItWorksFrames(howItWorksFrames);`.
2. Write a helper `setActiveStep(step)` that selects all elements matching `#how-it-works [data-step]` and, for each, adds class `active` if its `data-step` attribute equals `String(step)`, else removes `active`.
3. Select all elements matching `#how-it-works [data-step]` and attach a `click` listener to each: on click, read the element's `data-step` attribute, convert to a number, call `renderFrame(svgEl, stepFrames[step - 1])`, then call `setActiveStep(step)`.
4. On load (immediately, not waiting for a click): call `renderFrame(svgEl, stepFrames[0])` and `setActiveStep(1)`.

**Step 5: Add interaction styles to `explain.css`**

Add rules for `#how-it-works li[data-step]`: `cursor: pointer`, small negative-margin padding so the hover/active background doesn't shift text (matching the existing `.quiz-q:hover` pattern of `background: var(--paper-dark)` on hover), and an `.active` class using the same `background: var(--paper-dark)` so the currently-shown step stays visually distinguishable at rest (not just on hover).

- [ ] **Step 1:** Write `selectHowItWorksFrames` as specified.
- [ ] **Step 2:** Add the `viz-plate`/SVG markup to `#how-it-works` as specified.
- [ ] **Step 3:** Add `data-step` attributes to both language `<ol>`s as specified.
- [ ] **Step 4:** Add click wiring and default-state rendering as specified.
- [ ] **Step 5:** Add the interaction CSS as specified.
- [ ] **Step 6: Syntax check**

  Run: `node --check viz-bubble-sort.js`
  Expected: no output, exit code 0.

- [ ] **Step 7: Browser verification**

  Serve the repo and open `algos/bubble-sort.html`. Confirm: step 1 is shown and highlighted on load; clicking each of steps 2-6 (in English) updates the figure and moves the highlight; switching language via `#lang-toggle` keeps the same step highlighted in the Uzbek list; clicking a step in Uzbek and switching back to English shows that same step highlighted.

- [ ] **Step 8: Commit**

  Stage `viz-bubble-sort.js`, `algos/bubble-sort.html`, `explain.css` and commit with message `feat: add clickable step figure to bubble sort how-it-works section`.

---

### Task 3: `#complexity` comparison-count staircase figure

**Files:**
- Modify: `viz-bubble-sort.js` (add a new frame generator and new wiring)
- Modify: `algos/bubble-sort.html:72-83` (the `#complexity` section)

**Interfaces (consumed from Task 1):**
- Uses `renderFrame` and `createPlayer` exactly as already defined.

**Step 1: Write `buildComplexityFrames()` in `viz-bubble-sort.js`**

No arguments — the 6-pass comparison counts for the fixed 7-element example are constant: `[6, 5, 4, 3, 2, 1]`. Build an array of 6 frames. For frame index `k` (0 through 5): construct a `bars` array of 6 entries, one per pass `i` (0 through 5) — for `i <= k`, the bar is `{ id: i, value: countsForPass[i], position: i, state: 'sorted' }` (revealed, mustard); for `i > k`, the bar is `{ id: i, value: 0, position: i, state: 'default' }` (not yet revealed, flat). Set `holdMs: 650` for frames where `k < 5`, and `holdMs: 1200` for the final frame (`k === 5`). Return the 6-frame array.

**Step 2: Add the SVG and Replay button to the HTML**

In `algos/bubble-sort.html`, inside `<section class="explain-section" id="complexity">`, insert as the first child (before `.i-en`): a `<div class="viz-plate">` containing `<svg id="bs-complexity-svg" viewBox="0 0 340 140" role="img" aria-label="Animated diagram of comparison counts shrinking across bubble sort's passes"></svg>` followed by `<button type="button" class="viz-replay" id="bs-complexity-replay" aria-label="Replay animation">↺ Replay</button>`.

**Step 3: Add wiring in `viz-bubble-sort.js`**

Inside the existing `DOMContentLoaded` handler, after the `#how-it-works` wiring added in Task 2, add: look up `document.getElementById('bs-complexity-svg')`. If present, build `var complexityFrames = buildComplexityFrames();`, create `var complexityPlayer = createPlayer(complexitySvgEl, complexityFrames);`, call `complexityPlayer.play();` immediately, then look up `document.getElementById('bs-complexity-replay')` and, if present, attach a `click` listener that calls `complexityPlayer.play()`.

- [ ] **Step 1:** Write `buildComplexityFrames` as specified.
- [ ] **Step 2:** Add the `viz-plate`/SVG/Replay markup to `#complexity` as specified.
- [ ] **Step 3:** Add the wiring as specified.
- [ ] **Step 4: Syntax check**

  Run: `node --check viz-bubble-sort.js`
  Expected: no output, exit code 0.

- [ ] **Step 5: Browser verification**

  Serve the repo and open `algos/bubble-sort.html`, scroll to `#complexity`. Confirm the 6 bars reveal left to right in a shrinking staircase (6,5,4,3,2,1) automatically on load, stop after the last bar (no auto-restart), and clicking `↺ Replay` restarts the reveal from the beginning.

- [ ] **Step 6: Commit**

  Stage `viz-bubble-sort.js`, `algos/bubble-sort.html` and commit with message `feat: add complexity staircase figure to bubble sort explain page`.

---

### Task 4: Full-page manual verification

**Files:** none (verification only; fix forward in the files above if issues are found)

**Step 1: Serve and load the page**

Run: `python3 -m http.server 8000` from the repo root, open `http://localhost:8000/algos/bubble-sort.html`.

**Step 2: Verify all three figures independently**

Confirm `#intuition` autoplays once and its Replay button works (regression check), `#how-it-works` responds to step clicks as in Task 2, and `#complexity` autoplays its staircase and Replay works as in Task 3 — all three at the same time on one page load, none interfering with another (this is the main risk the Task 1 `WeakMap` refactor addresses).

**Step 3: Verify reduced motion**

Enable "reduce motion" in OS/browser settings, reload. Confirm all three figures still render correctly (bars appear in their final positions/colors per frame without animated transitions) and none auto-loops.

**Step 4: Verify responsive layout**

Resize to ~375px wide. Confirm all three `.viz-plate` figures and the `#how-it-works` step list remain usable — list items still tappable, figures don't overflow.

**Step 5: Fix forward if needed**

If any check fails, fix the relevant file and re-run Steps 1-4. Commit fixes with message `fix: correct bubble sort multi-figure behavior` only if changes were made.

- [ ] **Step 1:** Serve and load the page.
- [ ] **Step 2:** Verify all three figures independently and together.
- [ ] **Step 3:** Verify reduced-motion behavior across all three figures.
- [ ] **Step 4:** Verify responsive layout.
- [ ] **Step 5:** Fix forward and commit only if changes were made.
