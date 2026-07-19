# Binary Search Animation Figures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two animated figures to `algos/binary-search.html` — an autoplay+replay search animation in `#intuition`, and a 7-step click-through freeze-frame viewer in `#how-it-works` — following the same pattern established on `bubble-sort.html`.

**Architecture:** New isolated file `viz-binary-search.js`, structurally mirroring `viz-bubble-sort.js` (`WeakMap`-cached `renderFrame`, `createPlayer` autoplay-once-with-replay) but with its own frame generator (`buildSearchFrames`) and state vocabulary (`active`/`comparing`/`discarded`/`found`) suited to binary search. No changes to `viz-bubble-sort.js`.

**Tech Stack:** Vanilla JS (matching the existing file style), inline SVG, plain CSS. No new CSS needed — `.viz-plate`, `.viz-replay`, and `#how-it-works li[data-step]` are already generic (added during the bubble-sort work) and apply here unchanged.

## Global Constraints

- New file `viz-binary-search.js` at repo root, loaded only by `algos/binary-search.html`.
- Fixed example data for both figures: sorted array `[2, 5, 8, 12, 16, 23, 38]`.
- Bar geometry matches `viz-bubble-sort.js` exactly: 340×140 viewBox, `PAD_X = 10`, `GAP = 6`, `BASELINE = 130`, `MAX_BAR_H = 110`.
- No test framework exists in this repo. Verify JS syntax with `node --check`; verify behavior in a browser.
- Commit once per task, Conventional Commits format, lowercase type, imperative mood.

---

### Task 1: Core engine + `#intuition` figure

**Files:**
- Create: `viz-binary-search.js`
- Modify: `algos/binary-search.html:32-45` (the `#intuition` section)

**Interfaces (produced by this task, consumed by Task 2):**
- `buildSearchFrames(values, target)` — returns an array of frame objects, each `{ bars: Array<{id, value, position, state}>, holdMs }`, where `id === position` always (bars never move in this figure, unlike bubble-sort) and `state` is one of `'active' | 'comparing' | 'discarded' | 'found'`.
- `renderFrame(svgEl, frame)` and `createPlayer(svgEl, frames)` — same signatures and behavior as their `viz-bubble-sort.js` counterparts (per-SVG `WeakMap` rect cache; single-pass playback with a `play()` method that can be called again to replay).

**Step 1: Write `buildSearchFrames(values, target)`**

Behavior it must implement exactly:
1. Initialize `lo = 0`, `hi = values.length - 1`. Build an initial `bars` array: one entry per value, `id`/`position` both equal to the value's index, `state: 'active'`. Push a frame `{ bars: <that array>, holdMs: 550 }` — this is the "boundaries just set" frame.
2. Loop while `lo <= hi`:
   - Compute `mid = lo + Math.floor((hi - lo) / 2)`.
   - Build a **compare frame**: bars with index `< lo` or `> hi` get `state: 'discarded'`; the bar at index `mid` gets `state: 'comparing'`; all other bars with index in `[lo, hi]` get `state: 'active'`. Push this frame with `holdMs: 550`.
   - If `values[mid] === target`: build a **found frame** — same as the compare frame just pushed, except the bar at `mid` becomes `state: 'found'`. Push it with `holdMs: 1200`, then stop the loop (return the frames built so far).
   - If `values[mid] < target`: set `lo = mid + 1`.
   - Else (`values[mid] > target`): set `hi = mid - 1`.
   - Build a **resolve frame** reflecting the new `lo`/`hi`: bars with index outside the new `[lo, hi]` (including the just-checked `mid`) get `state: 'discarded'`; bars still inside stay `state: 'active'`. Push this frame with `holdMs: 750`.
3. If the loop exits because `lo > hi` (never found), do not push any further frames — the last **resolve frame** already pushed has every bar `'discarded'`, which is the correct "search exhausted" visual. Return the frames built so far.
4. As a final adjustment after the whole function body: whatever frame ends up last in the returned array, set its `holdMs` to `1200` (matching the "hold before stopping" convention from `viz-bubble-sort.js`, regardless of whether the sequence ended via a found frame or via exhaustion).

**Step 2: Write `stateColors(state)`**

A local function (not shared with `viz-bubble-sort.js`) returning `{ fill, stroke, width, opacity }` for a bar's `state`:
- `'active'` → fill `var(--paper-dark)`, stroke `var(--ink)`, width `1.5`, opacity `1`.
- `'comparing'` → fill `var(--paper-dark)`, stroke `var(--rust)`, width `2.5`, opacity `1`.
- `'discarded'` → fill `var(--paper-dark)`, stroke `var(--ink)`, width `1.5`, opacity `0.3`.
- `'found'` → fill `var(--mustard)`, stroke `var(--ink)`, width `1.5`, opacity `1`.

**Step 3: Write `renderFrame(svgEl, frame)`**

Same structure as `viz-bubble-sort.js`'s version (module-scoped `var rectCaches = new WeakMap();`, look up or create-and-cache one `<rect>` per bar keyed by `id` on first call for a given `svgEl`, then on every call update each rect's `x`/`y`/`width`/`height`/`fill`/`stroke`/`stroke-width`/`opacity` from the frame's bar data and `stateColors`). Bar `x` comes from `position` (here always equal to `id`, so bars never move — no swap animation needed for this figure, only fill/stroke/opacity transitions). Height/`y` computed from `value` scaled against the max value in `values` (same approach as `viz-bubble-sort.js`).

**Step 4: Write `createPlayer(svgEl, frames)`**

Identical shape to `viz-bubble-sort.js`'s version: tracks a `pendingTimeout`, exposes a `play()` method that clears any pending timeout, resets to frame index 0, and schedules through the frames via `setTimeout` using each frame's `holdMs`, stopping (not looping) after the last frame.

**Step 5: Add the `#intuition` markup**

In `algos/binary-search.html`, inside `<section class="explain-section" id="intuition">`, insert as the first child (before `.i-en`): a `<div class="viz-plate">` containing `<svg id="bs-intuition-svg" viewBox="0 0 340 140" role="img" aria-label="Animated diagram of binary search narrowing a sorted list to find a target"></svg>` and `<button type="button" class="viz-replay" id="bs-viz-replay" aria-label="Replay animation">↺ Replay</button>`.

**Step 6: Trim the intuition prose**

Replace the three `<p>` elements in `.i-en` (`algos/binary-search.html:35-37`) with this single paragraph:

> Watch the bars below: each round checks the middle of the current range and throws away the half that can't contain the target. Do that enough times and a range of thousands shrinks to one candidate in about twenty comparisons — but only because the array is sorted.

Replace the three `<p>` elements in `.i-uz` (`algos/binary-search.html:41-43`) with this single paragraph:

> Quyidagi ustunlarga qarang: har bosqich joriy diapazonning o'rtasini tekshiradi va target bo'lishi mumkin bo'lmagan yarmini tashlab yuboradi. Buni yetarlicha takrorlasangiz, minglab elementli diapazon atigi yigirmaga yaqin solishtirishda bitta nomzodgacha qisqaradi — lekin bu faqat array saralangan bo'lgani uchun ishlaydi.

**Step 7: Wire it up**

At the bottom of `viz-binary-search.js`, inside `document.addEventListener('DOMContentLoaded', function(){ ... })`: look up `document.getElementById('bs-intuition-svg')`; if present, build `var frames = buildSearchFrames([2, 5, 8, 12, 16, 23, 38], 16);`, create `var player = createPlayer(svgEl, frames);`, call `player.play();`, then look up `document.getElementById('bs-viz-replay')` and, if present, attach a `click` listener calling `player.play()`.

**Step 8: Add the script tag**

In `algos/binary-search.html`, immediately after the existing `<script src="../explain.js" defer></script>` line, add `<script src="../viz-binary-search.js" defer></script>`.

- [ ] **Step 1:** Write `buildSearchFrames` as specified.
- [ ] **Step 2:** Write `stateColors` as specified.
- [ ] **Step 3:** Write `renderFrame` as specified.
- [ ] **Step 4:** Write `createPlayer` as specified.
- [ ] **Step 5:** Add the `#intuition` `viz-plate`/svg/replay markup as specified.
- [ ] **Step 6:** Trim the EN and UZ intuition prose as specified.
- [ ] **Step 7:** Wire the `#intuition` figure as specified.
- [ ] **Step 8:** Add the script tag as specified.
- [ ] **Step 9: Syntax check**

  Run: `node --check viz-binary-search.js`
  Expected: no output, exit code 0.

- [ ] **Step 10: Browser verification**

  Serve the repo (`python3 -m http.server`), open `algos/binary-search.html`. Confirm the `#intuition` figure autoplays once: bars dim (discarded) and highlight (comparing) across 3 rounds, ending with one bar mustard (found), and stays there (no loop). Confirm `↺ Replay` restarts it.

- [ ] **Step 11: Commit**

  Stage `viz-binary-search.js`, `algos/binary-search.html` and commit with message `feat: add binary search intuition animation`.

---

### Task 2: `#how-it-works` click-through step figure

**Files:**
- Modify: `viz-binary-search.js` (add step-frame assembly and wiring)
- Modify: `algos/binary-search.html:47-71` (the `#how-it-works` section)

**Interfaces (consumed from Task 1):**
- Uses `buildSearchFrames` and `renderFrame` exactly as already defined.
- Reuses the existing shared CSS: `.viz-plate` and `#how-it-works li[data-step]` (with its `:hover`/`.active` background rule) already exist in `explain.css` from the bubble-sort work and apply automatically since they're not scoped to a specific page — no CSS changes needed in this task.

**Step 1: Assemble the 7 step frames**

Inside the `DOMContentLoaded` handler in `viz-binary-search.js`, after the `#intuition` wiring from Task 1: look up `document.getElementById('bs-howitworks-svg')`. If present:
1. Build `var found = buildSearchFrames([2, 5, 8, 12, 16, 23, 38], 16);` (7 frames: index 0 initial, 1 round-1-compare, 2 round-1-resolve, 3 round-2-compare, 4 round-2-resolve, 5 round-3-compare, 6 round-3-found).
2. Build `var notFound = buildSearchFrames([2, 5, 8, 12, 16, 23, 38], 17);` (also 7 frames, index 6 being the terminal "exhausted, not found" frame).
3. Build `var stepFrames = [found[0], found[1], found[6], found[2], found[4], found[3], notFound[6]];` — step 1 through step 7 in order, per the design's step-to-frame mapping.

**Step 2: Add the SVG container to the HTML**

In `algos/binary-search.html`, inside `<section class="explain-section" id="how-it-works">`, insert as the first child (before `.i-en`): a `<div class="viz-plate">` containing `<svg id="bs-howitworks-svg" viewBox="0 0 340 140" role="img" aria-label="Binary search step viewer — click a step below to see it"></svg>`.

**Step 3: Add `data-step` attributes to both language lists**

In both the `.i-en` and `.i-uz` `<ol>` elements inside `#how-it-works` (7 `<li>`s each, at `algos/binary-search.html:51-57` and `:63-69`), add `data-step="1"` through `data-step="7"` in order, for both languages.

**Step 4: Add click wiring and default state**

Continuing the Task 2 Step 1 block: write a `setActiveStep(step)` helper (selects all `#how-it-works [data-step]` elements, toggles class `active` on the one whose `data-step` equals `String(step)`), attach a `click` listener to each `#how-it-works [data-step]` element that reads its `data-step`, calls `renderFrame(svgEl, stepFrames[step - 1])`, then `setActiveStep(step)`. On load (before any click), call `renderFrame(svgEl, stepFrames[0])` and `setActiveStep(1)`.

- [ ] **Step 1:** Assemble `stepFrames` as specified.
- [ ] **Step 2:** Add the `viz-plate`/svg markup to `#how-it-works` as specified.
- [ ] **Step 3:** Add `data-step` attributes to both language lists as specified.
- [ ] **Step 4:** Add click wiring and default-state rendering as specified.
- [ ] **Step 5: Syntax check**

  Run: `node --check viz-binary-search.js`
  Expected: no output, exit code 0.

- [ ] **Step 6: Browser verification**

  Serve the repo and open `algos/binary-search.html`. Confirm step 1 is shown and highlighted by default. Click through steps 2-7 in English and confirm each renders a visually distinct, sensible state (step 3 shows a mustard "found" bar; step 7 shows every bar dimmed with none mustard). Switch language via `#lang-toggle` and confirm the same step stays highlighted; click a step in Uzbek and confirm it stays highlighted after switching back to English.

- [ ] **Step 7: Commit**

  Stage `viz-binary-search.js`, `algos/binary-search.html` and commit with message `feat: add clickable step figure to binary search how-it-works section`.

---

### Task 3: Full-page manual verification

**Files:** none (verification only; fix forward in the files above if issues are found)

**Step 1: Serve and load the page**

Run: `python3 -m http.server 8000` from the repo root, open `http://localhost:8000/algos/binary-search.html`.

**Step 2: Verify both figures together**

Confirm `#intuition` autoplays once and `#how-it-works` responds to clicks, both present on the same page load without interfering with each other (each figure's SVG has its own independent rect cache via `WeakMap`, same as bubble-sort's multi-figure setup).

**Step 3: Verify reduced motion**

Enable "reduce motion" in OS/browser settings, reload. Confirm both figures still render correctly (the existing shared `.viz-plate rect` media-query rule already disables transitions; no new JS branching was added in this plan, so this should work automatically).

**Step 4: Verify responsive layout**

Resize to ~375px wide. Confirm both `.viz-plate` figures and the `#how-it-works` step list remain usable, no horizontal overflow.

**Step 5: Fix forward if needed**

If any check fails, fix the relevant file and re-run Steps 1-4. Commit fixes with message `fix: correct binary search figure behavior` only if changes were made.

- [ ] **Step 1:** Serve and load the page.
- [ ] **Step 2:** Verify both figures together.
- [ ] **Step 3:** Verify reduced-motion behavior.
- [ ] **Step 4:** Verify responsive layout.
- [ ] **Step 5:** Fix forward and commit only if changes were made.
