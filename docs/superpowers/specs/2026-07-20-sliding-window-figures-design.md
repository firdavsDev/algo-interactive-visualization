# Animation figures on sliding-window.html

## Scope

`algos/sliding-window.html`, `#intuition` + `#how-it-works` (no `#complexity`). New isolated file `viz-sliding-window.js`. New visual element not used on prior pages: a translucent window-box overlay spanning several bars at once (bars themselves only ever have 2 states, `default`/`best` — no per-bar comparing/discarding).

## Fixed example data

Array `[2, 4, 7, 1, 5, 9, 3, 6]`, window size `k = 3`. Window sums in order: `13, 12, 13, 15, 17, 18` — best updates at windows 4, 5, 6 (0-indexed slide 3, 4 not better; slide 5, 6, 7 each strictly better), giving a clean mix of "no update" and "update" moments.

## `buildSlidingWindowFrames(values, k)`

Each frame is `{ bars: Array<{id, value, state}>, windowBox: {start, end} | null, holdMs }`. Bars never move (`position === id` always); only `state` (`'default'` or `'best'`) changes.

1. **Frame 0 (pre):** `windowBox: null`, every bar `'default'` — nothing built yet.
2. **Frame 1 (build):** `windowBox: {start: 0, end: k-1}`, bars still all `'default'` — first window summed, not yet recorded.
3. **Frame 2 (record):** same `windowBox`, bars `0..k-1` become `'best'` — `best = window_sum`.
4. **For each `i` from `k` to `values.length - 1`:** push a **slide frame** — `windowBox: {start: i-k+1, end: i}`, bar states unchanged (still reflecting the previous best). Then compute `sum` of the new window; if `sum > best`: update `best = sum`, revert the old best-range bars to `'default'`, mark the new window's bars `'best'`; push a **result frame** with the same `windowBox` and updated bar states (identical to the slide frame's bars if no update happened).

`holdMs`: frame 0 → 550, frame 1 → 550, frame 2 → 750, each slide frame → 550, each result frame → 750. The very last frame in the array gets `holdMs: 1200` regardless of type.

For `[2,4,7,1,5,9,3,6]`, `k=3` this produces exactly 13 frames (indices 0-12): `0`=pre, `1`=build, `2`=record, then slide/result pairs at `(3,4)`, `(5,6)`, `(7,8)`, `(9,10)`, `(11,12)` for `i = 3,4,5,6,7`. Only `i=5,6,7` (pairs at `(7,8)`, `(9,10)`, `(11,12)`) actually update best; `i=3,4` (pairs `(3,4)`, `(5,6)`) don't.

**Rendering:** bars use the same rect-per-index approach as every prior array page (`fill: var(--mustard)` for `'best'`, `var(--paper-dark)` for `'default'`, `stroke: var(--ink)` always). The window box is one additional `<rect>` (not per-bar — cached separately, e.g. `els.windowRect`), spanning from the left edge of bar `start` to the right edge of bar `end`, full chart height, `fill: var(--rust)` at `opacity: 0.14`, `stroke: var(--rust)`, dashed (`stroke-dasharray: 4 3`) — matching the existing dashed-window precedent already used on the main page's sliding-window specimen (`app.js:1160`). When `windowBox` is `null` (frame 0 only), the window rect's `opacity` is set to `0` instead of removing it.

## `#intuition`

`viz-plate` + `svg#bs-intuition-svg` (340×140) + `viz-replay`, first child of `#intuition`. `buildSlidingWindowFrames([2,4,7,1,5,9,3,6], 3)` autoplays once via `createPlayer`, stops on the final frame (best window `[5,7]`, sum 18), replay restarts.

Trimmed English: "Watch the bars below: the dashed box is the current window sliding one step at a time — only the two edge values change each step, and the gold bars mark the best window found so far."

Trimmed Uzbek: "Quyidagi ustunlarga qarang: shtrixli quti — bir qadamda bir marta siljiydigan joriy window — har qadamda faqat ikkita chekka qiymat o'zgaradi, oltin ustunlar esa hozirgacha topilgan eng yaxshi window'ni belgilaydi."

## `#how-it-works`

`viz-plate` + `svg#bs-howitworks-svg`, first child of `#how-it-works`. Both language `<ol>`s (7 items) get `data-step="1"`..`"7"`. Same click/active-highlight model as every prior page.

Step mapping, from `frames = buildSlidingWindowFrames([2,4,7,1,5,9,3,6], 3)`:
1. `frames[0]` — fix `k`, check array length (pre-build state).
2. `frames[1]` — build the first window by summing.
3. `frames[2]` — record `best = window_sum`.
4. `frames[3]` — first slide (`i=3`): subtract the trailing value, add the leading one.
5. `frames[8]` — the first update moment (`i=5`'s result frame): best visibly jumps from the old window to the new one.
6. `frames[9]` — a later slide (`i=6`), showing the repeat continuing.
7. `frames[12]` — final frame: the best window found (`[5,7]`, sum 18).

Default on load: step 1 rendered and active.

## Verification

`node --check viz-sliding-window.js`; browser checks for `#intuition` autoplay-once+replay (window box slides, best bars turn mustard and relocate twice), all 7 `#how-it-works` steps (both languages, active state persists across language switch), reduced motion, mobile width.
