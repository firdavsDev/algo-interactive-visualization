# Intuition Animation (Bubble Sort Pilot) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace most of `algos/bubble-sort.html`'s prose-only `#intuition` section with a small autoplaying SVG bar animation that visually demonstrates bubble sort, trimming the prose to a short supporting paragraph.

**Architecture:** A new isolated vanilla-JS file (`viz-bubble-sort.js`, loaded only by `bubble-sort.html`) runs the real bubble sort algorithm over a fixed 7-value array to precompute a sequence of "frames," then plays those frames back on a timer into an SVG bar chart, looping forever (once, under reduced motion). No build step, no framework, matches the site's existing vanilla-JS patterns (`explain.js`, `app.js`).

**Tech Stack:** Vanilla JS (ES5-style IIFE, matching `explain.js`), inline SVG, plain CSS (`explain.css`). No dependencies, no test framework.

## Global Constraints

- New JS file lives at repo root as `viz-bubble-sort.js`, loaded **only** by `algos/bubble-sort.html` — do not touch `explain.js`, `app.js`, or any other explain page.
- No user controls (no play/step/reset/shuffle) — autoplays on `DOMContentLoaded`, no `localStorage` reads/writes.
- Silent — never call `playClick()` or produce audio.
- Visualization markup sits inside `#intuition`, **outside** the `.i-en`/`.i-uz` divs (it has no text, must stay visible in both languages).
- Colors: `default` state → `var(--paper-dark)` fill / `var(--ink)` stroke; `comparing` → `var(--rust)`; `swapping` → `var(--rust)` + CSS transition on position; `sorted` → `var(--mustard)` fill.
- Respect `prefers-reduced-motion: reduce` — play the frame sequence once, then stop on the final sorted frame (no infinite loop).
- No test framework exists in this repo. Verify JS syntax with `node --check <file>.js`; verify actual behavior by serving the repo (`python3 -m http.server`) and checking in a browser. Do not invent test scripts.
- Commit once per task (this repo's convention is one focused commit per unit of work), Conventional Commits format (`feat:`, `fix:`, `docs:`), lowercase type, imperative mood.

---

### Task 1: Frame generator, bar renderer, and loop driver — `viz-bubble-sort.js`

**Files:**
- Create: `viz-bubble-sort.js`

**Interfaces (produced by this task, consumed by Task 2 via the HTML page):**
- On `DOMContentLoaded`, the script looks up `document.getElementById('bs-intuition-svg')`. If not found, it does nothing (defensive — matches `explain.js`'s existing `if (langBtn) {...}` guard pattern at `explain.js:46`).
- If found, it builds frames from a fixed hardcoded input array `[5, 3, 8, 1, 7, 2, 6]` (7 distinct values, visually distinct bar heights) and starts the loop.
- No other globals or exports are required — everything can live inside one top-level IIFE, matching `explain.js`'s `(function(){ 'use strict'; ... })();` wrapper.

**Internal data model — "bar" and "frame":**
Each of the 7 input values gets a stable identity assigned once, at generation time: `id` = its original index in the input array (0-6, never reassigned). A **bar** is `{ id, value, position, state }` where:
- `value` never changes after creation (it belongs permanently to that `id`).
- `position` is the bar's current slot (0-6), and changes only when that bar is involved in a swap.
- `state` is one of `'default'`, `'comparing'`, `'swapping'`, `'sorted'`.

A **frame** is `{ bars: Array<Bar>, holdMs: number }` — a full snapshot of all 7 bars' positions/states at one instant, plus how long the loop driver should display it before advancing.

**Step 1: Write `buildBubbleSortFrames(values)`**

Behavior it must implement exactly:
1. Initialize 7 bars: `id` = index into `values`, `value` = `values[id]`, `position` = `id`, `state` = `'default'`.
2. Run standard bubble sort over the bars' `position` order (i.e. operate on an array of bar objects ordered by current `position`, comparing adjacent pairs by `.value`).
3. Before deciding each adjacent comparison (positions `i`, `i+1`): emit a frame that is a deep copy of the current bar list, with the two bars at `i`/`i+1` set to `state: 'comparing'`, every bar already known-sorted (see step 5) kept as `'sorted'`, everything else `'default'`. Set `holdMs: 550` on this frame.
4. If the comparison requires a swap (left value > right value): swap the two bars' `position` values, then emit a second frame (deep copy) with those same two bars now at their new positions and `state: 'swapping'`, other states unchanged from step 3's frame. Set `holdMs: 750` on this frame (gives the CSS position transition — see Task 3 — time to finish before the next frame renders).
5. After each full pass completes, the bar now sitting at the highest unsorted position has settled — mark that `id` as permanently `'sorted'` for all subsequent frames (bubble sort's standard "shrink the unsorted suffix by one" invariant). Track this as a growing set of sorted ids as passes complete.
6. Continue until the array is fully sorted. Emit one final frame with every bar `state: 'sorted'` and `holdMs: 1200`.
7. Return the full ordered array of frames.

**Step 2: Write `renderFrame(svgEl, frame)`**

Behavior it must implement exactly:
1. On its first call for a given `svgEl`, create one SVG `<rect>` child per bar (7 total), and store a reference to each rect keyed by `id` (e.g. an array/object attached via a closure variable scoped to this render session — reset if `renderFrame` is ever called for a different `svgEl`, which in practice never happens since there's only one instance on this page).
2. On every call (including the first, immediately after creating the rects): for each bar in `frame.bars`, update that bar's `id`-keyed rect's attributes:
   - `x`: computed from `bar.position` (evenly spaced slots spanning the SVG's viewBox width, with small gaps between bars — exact slot width is an implementation detail, just needs to fit 7 bars with visible gaps inside the viewBox with no overflow or overlap).
   - `y` / `height`: computed from `bar.value` scaled proportionally against the max value in the input set, anchored to the bottom of the viewBox (tallest bar reaches near the top, matching the site's existing bar-chart convention seen in `app.js:419`).
   - `width`: constant, same as the slot width used for `x` spacing.
   - `fill` / `stroke`: set per the Global Constraints color rules based on `bar.state`.
3. Do not recreate or reorder DOM nodes on update calls — only attribute changes, so the CSS transition defined in Task 3 animates smoothly between frames.

**Step 3: Write the loop driver and wire it to `DOMContentLoaded`**

Behavior it must implement exactly:
1. A function (e.g. `startLoop(svgEl, frames, reducedMotion)`) that keeps a current frame index starting at 0.
2. It calls `renderFrame(svgEl, frames[index])`, then schedules the next step via `setTimeout` using the current frame's `holdMs`.
3. On each scheduled tick: increment the index. If `index < frames.length`, render that frame and schedule again. If `index === frames.length` (sequence just finished):
   - If `reducedMotion` is `true`: stop — do not reset or reschedule, leaving the final (fully sorted) frame displayed permanently.
   - If `reducedMotion` is `false`: reset `index` to 0, render `frames[0]` again, and continue the same schedule (i.e. the loop repeats indefinitely). The final frame's own `holdMs: 1200` (set in Step 1) already provides the pause before this restart.
4. At the bottom of the file, inside a `document.addEventListener('DOMContentLoaded', function(){ ... })` block (matching `explain.js:36`'s pattern): look up `bs-intuition-svg` (guard if missing, per the Interfaces section above), compute `reducedMotion` via `window.matchMedia('(prefers-reduced-motion: reduce)').matches` (guard with try/catch in case `matchMedia` is unsupported, defaulting `reducedMotion` to `false` on failure — matches this codebase's existing defensive try/catch style for browser API access, e.g. `explain.js:6-13`), call `buildBubbleSortFrames([5, 3, 8, 1, 7, 2, 6])`, then call `startLoop(svgEl, frames, reducedMotion)`.

- [ ] **Step 1:** Implement `buildBubbleSortFrames` as specified above.
- [ ] **Step 2:** Implement `renderFrame` as specified above.
- [ ] **Step 3:** Implement the loop driver and `DOMContentLoaded` wiring as specified above.
- [ ] **Step 4: Syntax check**

  Run: `node --check viz-bubble-sort.js`
  Expected: no output, exit code 0.

- [ ] **Step 5: Commit**

  Stage `viz-bubble-sort.js` and commit with message `feat: add bubble sort intuition animation engine`.

---

### Task 2: Wire the animation into `algos/bubble-sort.html` and trim the prose

**Files:**
- Modify: `algos/bubble-sort.html:32-45` (the `#intuition` section)
- Modify: `algos/bubble-sort.html` (script tags near the closing `</body>`, currently at the line containing `<script src="../explain.js" defer></script>`)

**Interfaces (consumed from Task 1):**
- Requires an SVG element with `id="bs-intuition-svg"` present in the DOM before `viz-bubble-sort.js` runs (script uses `defer`, so it runs after parsing — order of the two `<script>` tags relative to each other doesn't matter, but both must have `defer` so they run after the SVG element exists).

**Step 1: Add the SVG container as the first child of `#intuition`, before `.i-en`**

Insert, as the first child inside `<section class="explain-section" id="intuition">` (i.e. immediately after that opening tag, before the existing `<div class="i-en">`):

A `<div class="intuition-viz">` wrapping an `<svg id="bs-intuition-svg" viewBox="0 0 340 140" role="img" aria-label="Animated diagram of bubble sort comparing and swapping seven bars">` with no children (Task 1's `renderFrame` populates it on load).

**Step 2: Replace the English intuition prose**

Inside `.i-en`, replace the current three `<p>` elements (`algos/bubble-sort.html:35-37`) with this single paragraph:

> Watch the bars below: each pass walks left to right, swapping any two neighbors that are out of order. The largest remaining value always "bubbles" to the end of the unsorted range — do enough passes and the whole row settles into order, one simple local swap at a time.

**Step 3: Replace the Uzbek intuition prose**

Inside `.i-uz`, replace the current three `<p>` elements (`algos/bubble-sort.html:41-43`) with this single paragraph:

> Quyidagi ustunlarga qarang: har bir pass chapdan o'ngga yurib, tartibsiz turgan har qanday qo'shni juftlikni almashtiradi. Qolgan eng katta qiymat doim tartiblanmagan qismning oxiriga "suzib" boradi — yetarlicha pass qilinsa, butun qator tartiblanadi, har safar bitta oddiy, mahalliy almashtirish orqali.

**Step 4: Add the script tag**

Immediately after the existing `<script src="../explain.js" defer></script>` line, add: `<script src="../viz-bubble-sort.js" defer></script>`.

- [ ] **Step 1:** Add the `.intuition-viz`/`svg#bs-intuition-svg` markup as specified.
- [ ] **Step 2:** Replace the English prose as specified.
- [ ] **Step 3:** Replace the Uzbek prose as specified.
- [ ] **Step 4:** Add the `viz-bubble-sort.js` script tag as specified.
- [ ] **Step 5: Commit**

  Stage `algos/bubble-sort.html` and commit with message `feat: wire bubble sort intuition animation into explain page`.

---

### Task 3: Style the animation container and bar transitions — `explain.css`

**Files:**
- Modify: `explain.css` (append a new rule block near the other content-section rules, e.g. after the `.explain-section` block ending at `explain.css:54`)

**Interfaces (consumed from Task 1 & 2):**
- Selector `.intuition-viz` styles the wrapper div added in Task 2.
- Selector `.intuition-viz rect` styles the bars created by Task 1's `renderFrame`.

**Step 1: Add the plate/container style**

Add a `.intuition-viz` rule matching the site's existing bordered-plate look (consistent with `pre.code` at `explain.css:58-68`): `1px solid var(--line)` border, background using `var(--plate)` (the same token the quiz widget uses at `explain.css:75`), `max-width: 100%` (it already sits inside the 760px `.explain-wrap` column), fixed height around 140px matching the SVG viewBox, `margin-bottom` spacing (e.g. 20px) before the trimmed paragraph that follows it in `.i-en`/`.i-uz`, and padding so bars don't touch the plate edge.

**Step 2: Add the bar transition style**

Add a `.intuition-viz rect` rule with `transition: x 0.35s ease, fill 0.2s ease, stroke 0.2s ease` so Task 1's per-frame attribute updates animate smoothly instead of jump-cutting.

- [ ] **Step 1:** Add the `.intuition-viz` container rule as specified.
- [ ] **Step 2:** Add the `.intuition-viz rect` transition rule as specified.
- [ ] **Step 3: Commit**

  Stage `explain.css` and commit with message `feat: style bubble sort intuition animation container`.

---

### Task 4: Full manual verification in browser

**Files:** none (verification only; fix forward in the files above if issues are found)

**Step 1: Serve the site**

Run: `python3 -m http.server 8000` from the repo root (background it or run in a separate terminal), then open `http://localhost:8000/algos/bubble-sort.html` in a browser.

**Step 2: Verify autoplay and loop**

Confirm the bar animation starts playing automatically without any click, bars visibly swap left/right with a smooth slide (not a jump), comparing bars highlight in the rust accent color, and sorted bars turn the mustard color as they settle. Let it run through a full cycle and confirm it restarts from the shuffled state after the ~1.2s pause on full-sorted.

**Step 3: Verify language toggle independence**

Click the `#lang-toggle` button (top of page). Confirm the animation keeps running uninterrupted (does not restart, flicker, or disappear) and the trimmed paragraph below it switches between the English and Uzbek text written in Task 2.

**Step 4: Verify reduced motion**

Enable "reduce motion" in OS or browser accessibility settings, reload the page. Confirm the animation plays exactly one full sequence and then stops on the sorted (all-mustard) frame, without restarting.

**Step 5: Verify responsive layout**

Resize the browser window down to ~375px wide (or use device emulation). Confirm `.intuition-viz` and its bars stay within the column, matching `explain.css`'s existing 600px breakpoint (`explain.css:113-118`) — no horizontal overflow or clipped bars.

**Step 6: Fix forward if needed**

If any check in Steps 2-5 fails, fix the relevant file (`viz-bubble-sort.js`, `algos/bubble-sort.html`, or `explain.css`) and re-run Steps 1-5. Once all checks pass, if any fixes were made, commit them with message `fix: correct bubble sort intuition animation behavior` (skip this step entirely if no fixes were needed — Tasks 1-3 already committed their working state).

- [ ] **Step 1:** Serve the site and open the page.
- [ ] **Step 2:** Verify autoplay and loop behavior.
- [ ] **Step 3:** Verify language toggle independence.
- [ ] **Step 4:** Verify reduced-motion behavior.
- [ ] **Step 5:** Verify responsive layout.
- [ ] **Step 6:** Fix forward and commit only if changes were made.
