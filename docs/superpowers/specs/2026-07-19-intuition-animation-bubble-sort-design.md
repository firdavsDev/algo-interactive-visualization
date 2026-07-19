# Intuition-section animation — bubble-sort.html pilot

## Problem

Explain pages (`algos/*.html`) currently explain each algorithm's intuition purely through prose analogy (e.g. bubble-sort.html's `#intuition` section: "Picture a line of people standing shoulder to shoulder..."). This is harder to follow than a visual would be. We want to replace most of that prose with an animated visualization on the pilot page, then roll the pattern out to the other 8 explain pages later as separate work.

## Scope

This spec covers **bubble-sort.html only**. Other explain pages (bfs, dfs, binary-search, two-pointers, fast-slow-pointers, dp-1d, sliding-window, prefix-sum) are out of scope — they get their own spec/plan once this pilot is validated.

## Approach

Small vanilla-JS engine that runs the real bubble sort algorithm over a fixed array, records one "frame" per comparison/swap, and plays those frames back on a loop via an SVG bar chart. No user controls (no play/step/reset) — it autoplays and loops forever (except under `prefers-reduced-motion`, see Accessibility).

Rejected alternatives:
- Pure CSS `@keyframes` animation (no JS): rigid, hard to keep visually "correct," and doesn't generalize to non-array algorithms (graphs) for future pages.
- Static SVG crossfade "filmstrip": too weak a sense of motion, reads as a slideshow rather than sorting.

## DOM placement

Inside `algos/bubble-sort.html`'s `<section class="explain-section" id="intuition">`, add a new SVG container **outside** the existing `.i-en` / `.i-uz` divs — the visualization has no text content, so it does not need per-language duplication and must stay visible regardless of which language div `explain.css`'s `body.lang-en .i-uz{ display:none }` / `body.lang-uz .i-en{ display:none }` rules are currently hiding.

Suggested structure within `#intuition`:
1. New `<div class="intuition-viz">` containing the SVG (`id="bs-intuition-svg"`), placed as the first child of the section, before `.i-en`/`.i-uz`.
2. `.i-en` / `.i-uz` divs keep their `<h2>` and now hold a single trimmed paragraph each (see Content changes below) instead of the current three.

## Content changes (trimmed prose)

Replace the three existing paragraphs in both `.i-en` and `.i-uz` with one short paragraph each that:
- Keeps the "why it's called bubble sort" framing in brief (largest value drifts to the end each pass).
- Explicitly defers the mechanical walkthrough to the animation (e.g. "Watch the bars below: ...").
- Stays roughly 2-3 sentences, not the current 3 full paragraphs.

Exact wording is an implementation-time decision (English written first, Uzbek translated to match, consistent with the rest of the site's dual-language authoring), not fixed in this spec.

## New file: `viz-bubble-sort.js`

Location: repo root (sibling to `explain.js`), loaded only by `algos/bubble-sort.html` via its own `<script src="../viz-bubble-sort.js">` tag after `../explain.js` — other explain pages do not load it, so this stays fully isolated from pages not yet touched.

Responsibilities, as three internal pieces:

**1. Frame generator** — given a fixed input array (e.g. 7 small integers, hardcoded, chosen to look visually distinct as bars), runs bubble sort and records a sequence of frames. Each frame captures: the current array values, and a per-index state tag (`default`, `comparing`, `swapping`, `sorted`) sufficient to render that instant. One frame per comparison and one per swap, plus trailing frames marking each newly-settled position as `sorted` at the end of each pass, ending in a frame where every index is `sorted`.

**2. SVG bar renderer** — pure function taking the SVG container element and one frame, (re)draws `rect` bars sized proportionally to value (same technique as `app.js`'s existing bar rendering, e.g. `app.js:419`), colored by state:
- `default` → `var(--paper-dark)` fill / `var(--ink)` stroke (matches the site's existing unselected-bar look)
- `comparing` → `var(--rust)` stroke/fill accent
- `swapping` → same accent, plus a brief CSS transition on `x` so the swap reads as physical movement rather than a jump-cut
- `sorted` → `var(--mustard)` fill, matching the "settled" look used elsewhere on the main page

**3. Loop driver** — advances through the frame list on a fixed interval (roughly 500-700ms per frame; swap frames may want slightly longer to let the CSS transition finish), and on reaching the final (`all sorted`) frame, holds for ~1.2s before restarting from frame 0. Runs via `setInterval`/`requestAnimationFrame`, started on `DOMContentLoaded` (mirroring `explain.js`'s existing `DOMContentLoaded` pattern), no external controls or state persisted to `localStorage`.

## Accessibility — `prefers-reduced-motion`

On load, check `window.matchMedia('(prefers-reduced-motion: reduce)')`. If it matches: play through the frame sequence exactly once, then stop on the final `sorted` frame (no restart loop). This still shows the process but avoids an unrequested infinite animation for users who've asked for reduced motion.

## Styling

Add a new rule block to `explain.css` (or a scoped `<style>`/class in the same stylesheet, consistent with how `explain.css` already owns all explain-page-specific styling):
- `.intuition-viz` — a bordered plate consistent with the site's existing `.plate`/`.code` block look (`var(--line)` border, `var(--plate)` or paper background), max-width matching `.explain-wrap`'s 760px column, roughly 140px tall, margin-bottom spacing before the trimmed paragraph.
- Bar `rect` elements use plain SVG attributes for fill/stroke (set by the renderer in JS, per frame) — no new CSS classes needed for bar coloring itself, only the container plate.

## Sound

Silent. `explain.js`'s existing `playClick()` is reserved for user-initiated actions (language toggle, quiz reveal); this animation plays and loops without any user action, so no sound is triggered on comparisons or swaps.

## Verification

No test/build tooling exists in this repo (per CLAUDE.md). Verify by:
- `node --check viz-bubble-sort.js` for syntax.
- Serving the repo (`python3 -m http.server`) and opening `algos/bubble-sort.html` in a browser: confirm the animation autoplays, loops correctly after reaching sorted, colors read clearly, layout doesn't break at mobile width (`explain.css`'s existing 600px breakpoint), and toggling EN/UZ via `#lang-toggle` doesn't affect or restart the animation.
- Manually enable "reduce motion" in OS/browser settings and confirm the animation plays once and stops instead of looping.
