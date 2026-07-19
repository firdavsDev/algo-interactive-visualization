# Algorithm Explanation Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add nine per-algorithm explanation pages (beginner deep dive + one LeetCode walkthrough + quiz, bilingual EN/UZ) to the static Algorithm Field Guide site.

**Architecture:** Nine self-contained HTML files under `algos/`, sharing `explain.css` and `explain.js`. Bilingual via dual content blocks (`.i-en` / `.i-uz`) toggled by a body class; language persisted in `localStorage` and shared with the main page. No build step.

**Tech Stack:** Plain HTML/CSS/vanilla JS. Fonts and visual style reuse existing `styles.css` variables.

**Spec:** `docs/superpowers/specs/2026-07-19-algo-explanation-pages-design.md` — read it before starting any task.

## Global Constraints

- No build step, no dependencies, no framework. Per-repo rule: nothing beyond static files.
- All user-facing text exists in both English and Uzbek; technical vocabulary (array, pointer, queue, window, swap, etc.) stays English in both.
- Default language: English.
- `localStorage` keys (exact): `afg-lang` with value `en` or `uz`; `afg-muted` with value `1` or `0`. All reads/writes wrapped in try/catch so missing localStorage never throws.
- Body language classes on explanation pages (exact): `lang-en`, `lang-uz`. Content block classes: `i-en`, `i-uz`.
- Explanation pages load stylesheets in order: Google Fonts (same link tags as `index.html`), `../styles.css`, `../explain.css`; scripts: `../explain.js` only (defer).
- Toggle button ids on every explanation page (exact, same as main page): `lang-toggle`, `sound-toggle`; same corner placement classes `sound-toggle` / `lang-toggle`.
- Python solution code appears as static `<pre class="code">` blocks styled like existing code panels; comments in English.
- Every page must pass: served via `python3 -m http.server`, browser console error-free (favicon 404 tolerated), language toggle flips every section, all links resolve.
- Commit after each task with a Conventional Commits message.

## Page order and file names (prev/next chain)

01 `bubble-sort.html` → 02 `binary-search.html` → 03 `bfs.html` → 04 `two-pointers.html` → 05 `sliding-window.html` → 06 `fast-slow-pointers.html` → 07 `prefix-sum.html` → 08 `dp-1d.html` → 09 `dfs.html`. Prev/next wraps nowhere: 01 has no prev, 09 has no next.

---

### Task 1: Shared infrastructure — `explain.css` + `explain.js`

**Files:**
- Create: `explain.css`
- Create: `explain.js`

**Interfaces:**
- Consumes: CSS custom properties from `styles.css` (`--ink`, `--ink-faint`, `--line`, `--plate`, fonts already loaded).
- Produces (later tasks rely on these exact contracts):
  - CSS: `body.lang-en .i-uz` and `body.lang-uz .i-en` are hidden. Classes styled: `.explain-wrap` (page column, max-width ~760px), `.explain-header` (specimen number, h1, tagline, back link), `.explain-section` (one content section with h2), `.quiz-item` / `.quiz-q` / `.quiz-a`, `.pn-nav` (prev/next row), `.code` reuse-compatible `pre` styling for Python blocks.
  - JS (IIFE, no globals): on DOMContentLoaded — reads `afg-lang` (default `en`), sets body class, wires `#lang-toggle` (flip class, persist key, update button label `UZ 🌐`/`EN 🌐`); reads `afg-muted`, wires `#sound-toggle` (flip label between speaker-on/off text, persist); wires every `.quiz-q` button to toggle the `hidden` attribute on its sibling `.quiz-a`; plays a short WebAudio click on quiz reveal and toggle press unless muted. Every wiring step null-checks its element.

**Steps:**
- [ ] Write `explain.css` implementing the visibility rules and classes above, matching the field-guide visual language (paper background, JetBrains Mono labels, Fraunces headings).
- [ ] Write `explain.js` implementing the behavior contract above.
- [ ] Verify: `node --check explain.js` passes.
- [ ] Commit: `feat: add shared styles and logic for explanation pages`.

### Task 2: Main page integration

**Files:**
- Modify: `app.js` (language init + persist; mute persist)
- Modify: `translations.js` (new key `learnMore`)
- Modify: `index.html` (18 links: one per toc card, one per specimen section)

**Interfaces:**
- Consumes: `afg-lang`, `afg-muted` keys from Task 1's contract.
- Produces: main page writes the same keys, so explanation pages and main page stay in sync both directions.

**Steps:**
- [ ] In `app.js`: initialize `currentLang` from `afg-lang` (fallback `en`); write the key inside the existing lang-toggle click handler; persist mute state to `afg-muted` in the existing sound-toggle handler and read it on init. All storage access in try/catch.
- [ ] In `translations.js`: add `learnMore` to both language objects (EN "Learn more →", UZ "Batafsil o'rganish →").
- [ ] In `index.html`: add a `data-i18n="learnMore"` link to each of the 9 toc cards and each of the 9 specimen sections, pointing at the matching `algos/<name>.html` from the page-order table.
- [ ] Verify: `node --check app.js translations.js`; serve, toggle language, reload — choice persists; all 18 links present.
- [ ] Commit: `feat: link main page to explanation pages and persist language`.

### Tasks 3–11: One explanation page per algorithm

Each of these nine tasks creates one file under `algos/` and follows the same structure and steps. A task's page contains, in order, each section written twice (`.i-en` + `.i-uz` sibling blocks):

1. Header — specimen number, algorithm name, one-line tagline, back link to `../index.html`, both toggle buttons.
2. Intuition — real-world analogy, 2–3 paragraphs, beginner language.
3. How it works — ordered list, 5–8 numbered steps.
4. Complexity — time and space with plain-language *why* (not just the symbol).
5. Common mistakes — 3–4 items with one-sentence fixes.
6. When to use — 2–4 pattern-recognition cues.
7. LeetCode practice — the task's assigned problem: number, title, link to leetcode.com, simple restatement, step-by-step solution build-up (3–5 stages of reasoning), final commented Python solution in a `<pre class="code">` block.
8. Check yourself — 2–3 `.quiz-item` blocks (question button + hidden answer).
9. Prev/next links per the page-order chain + footer identical to `index.html`'s (© 2026 Davronbek left, social icons right).

**Steps for every page task:**
- [ ] Create the file with all nine sections above, both languages, using Task 1's classes.
- [ ] Verify: serve site, open the page — console clean, toggle flips every section, quiz reveals work, back/prev/next links resolve, Python block renders styled.
- [ ] Commit: `feat: add <algorithm> explanation page`.

**Per-task assignments:**

### Task 3: `algos/bubble-sort.html` — Specimen 01
LC 912 Sort an Array. Teach bubble sort solution honestly, then a short note: LC 912 expects O(n log n) to fully pass — bubble sort teaches the concept; mention merge sort as the accepted approach. Complexity O(n²)/O(1). Quiz angle: why last element settles first; best case with early exit.

### Task 4: `algos/binary-search.html` — Specimen 02
LC 704 Binary Search. Complexity O(log n)/O(1). Mistakes must include off-by-one bounds and `mid` overflow note (not an issue in Python — say why). Quiz angle: why array must be sorted; steps for n=1000.

### Task 5: `algos/bfs.html` — Specimen 03
LC 994 Rotting Oranges. Complexity O(V+E) — for the grid, O(rows·cols). Mistakes include forgetting visited set and using a stack instead of a queue. Quiz angle: BFS vs DFS order; why BFS finds shortest path in unweighted graphs.

### Task 6: `algos/two-pointers.html` — Specimen 04
LC 167 Two Sum II. Complexity O(n)/O(1). Mistakes include moving the wrong pointer and using it on unsorted input. Quiz angle: which pointer moves when sum too small; why sortedness is required.

### Task 7: `algos/sliding-window.html` — Specimen 05
LC 643 Maximum Average Subarray I. Complexity O(n)/O(1). Mistakes include recomputing the window sum from scratch and off-by-one on window boundaries. Quiz angle: what gets subtracted/added on slide; fixed vs variable window.

### Task 8: `algos/fast-slow-pointers.html` — Specimen 06
LC 141 Linked List Cycle. Complexity O(n)/O(1). Mistakes include checking `fast` but not `fast.next` before advancing. Quiz angle: why the pointers must meet inside a cycle; speed ratio.

### Task 9: `algos/prefix-sum.html` — Specimen 07
LC 560 Subarray Sum Equals K. Complexity O(n)/O(n). Mistakes include forgetting to seed the map with prefix 0 and updating the map before lookup. Quiz angle: what `prefix[j] - prefix[i]` represents; why the hash map makes it O(n).

### Task 10: `algos/dp-1d.html` — Specimen 08
LC 70 Climbing Stairs. Complexity O(n)/O(1) with rolling variables (explain the O(n)-array version first). Mistakes include wrong base cases and recursion without memoization. Quiz angle: relation to Fibonacci; why answers build bottom-up.

### Task 11: `algos/dfs.html` — Specimen 09
LC 200 Number of Islands. Complexity O(rows·cols)/O(rows·cols) worst-case recursion depth. Mistakes include not marking visited before recursing and grid bounds checks. Quiz angle: DFS vs BFS for this problem; what "sinking" the island means.

### Task 12: Full-site verification + README

**Files:**
- Modify: `README.md` (project structure section gains `algos/`, `explain.css`, `explain.js`; features section mentions explanation pages)

**Steps:**
- [ ] Serve site. Click through: main page → every "Learn more" link → every prev/next chain hop → every back link. All resolve, console clean everywhere.
- [ ] Set language UZ on main page, open three different algo pages — all load in UZ. Set EN on an algo page, return to main page — main page loads EN.
- [ ] Toggle mute on one page, confirm it persists to another page.
- [ ] Update `README.md` per Files above.
- [ ] Commit: `docs: document explanation pages in README`.
