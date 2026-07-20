# Animation figures on prefix-sum.html

## Scope

`algos/prefix-sum.html`, `#intuition` + `#how-it-works` (8 steps here, not 7 — no `#complexity`). New isolated file `viz-prefix-sum.js`. New visual pattern: instead of one moving window (sliding-window) or a shrinking range (binary-search/two-pointers), this figure accumulates **multiple persistent overlay boxes**, one per subarray found, since the algorithm (prefix sum + hash map, counting subarrays summing to `k`) can find several matches across a single scan and none of them get discarded.

## Fixed example data

Array `[1, 2, 3, -3, 2]`, `k = 3`. Running the real algorithm (`seen = {0: [-1]}` meaning a prefix sum of 0 occurred once, conceptually "before the array starts"; scan left to right, `total += values[i]`, look up `need = total - k` in `seen`, then record `total` in `seen`) finds exactly 3 matching subarrays: `[0,1]` (`1+2=3`), `[2,2]` (`3` alone), and `[0,3]` (`1+2+3-3=3`) — a deliberately rich example with a repeat-lookup and an overlapping match, giving the `#how-it-works` steps real variety to point at.

## `buildPrefixSumFrames(values, k)`

Each frame is `{ bars: Array<{id, state}>, boxes: Array<[start, end]>, holdMs }`. `state` is `'default'` or `'current'` (the bar currently being scanned) — bars never turn "found"/mustard individually; instead, found subarrays are drawn as accumulating translucent overlay boxes (see Rendering).

1. **Frame 0:** every bar `'default'`, `boxes: []` — before the loop starts (`count = 0`, `total = 0`, `seen = {0: [-1]}` conceptually seeded).
2. **For each index `i` from `0` to `values.length - 1`:**
   - Push a **scan frame**: bar `i` becomes `'current'`, every other bar `'default'`, `boxes` unchanged from before. `holdMs: 550`.
   - Update `total += values[i]`; compute `need = total - k`. For visualization purposes (beyond what the real count-only algorithm tracks), the generator keeps a `seen` map from prefix-sum value to the **list of indices** where it occurred (`-1` representing "before the array," matching prefix sum `0`) — this is what lets the figure draw the exact matched ranges, not just a count. For every index `j` in `seen[need]` (if any), push `[j + 1, i]` onto `boxes` (a subarray starting right after position `j` and ending at `i`). Then append `i` to `seen[total]` (creating the list if it doesn't exist yet).
   - Push a **record frame**: same `'current'` bar, `boxes` now including any newly-found ranges from this step. `holdMs: 750`.
3. The final frame's `holdMs` is set to `1200` regardless of type (same convention as every prior page).

For `[1,2,3,-3,2]`, `k=3` this produces exactly 11 frames (indices 0-10): `0`=initial, then scan/record pairs at `(1,2)`, `(3,4)`, `(5,6)`, `(7,8)`, `(9,10)` for `i=0..4`. `boxes` grows to `[[0,1]]` at frame 4, `[[0,1],[2,2]]` at frame 6, `[[0,1],[2,2],[0,3]]` at frame 8, staying at 3 boxes through frame 10.

**Rendering:** bars use the same rect-per-index approach as every prior array page — `'current'` gets `fill: var(--paper-dark)`, `stroke: var(--rust)`, width 2.5; `'default'` gets `fill: var(--paper-dark)`, `stroke: var(--ink)`, width 1.5. Each entry in `boxes` is rendered as one translucent rect spanning from the left edge of bar `start` to the right edge of bar `end` (same geometry as sliding-window's window box), `fill: var(--mustard)` at `fill-opacity: 0.18`, `stroke: var(--mustard)`, dashed. Because the number of boxes changes frame to frame (0, 1, 2, or 3 of them), the renderer cannot cache a fixed set of box elements the way it caches bars — on every call it must clear and redraw all box rects fresh from the current frame's `boxes` array (cheap: at most 3 elements), while bar rects stay cached/reused exactly as in every prior page.

## `#intuition`

`viz-plate` + `svg#bs-intuition-svg` (340×140) + `viz-replay`, first child of `#intuition`. `buildPrefixSumFrames([1,2,3,-3,2], 3)` autoplays once, stops on the final frame (3 boxes visible), replay restarts.

Trimmed English: "Watch the bars below: as the scan moves right, every matching stretch that sums to the target gets boxed — no re-measuring, just one lookup per step against everything already seen."

Trimmed Uzbek: "Quyidagi ustunlarga qarang: skan o'ngga siljigan sari, target'ga teng bo'lgan har bir mos qism ramkaga olinadi — qayta o'lchash yo'q, har qadamda hozirgacha ko'rilganlar orasida bitta lookup, xolos."

## `#how-it-works`

`viz-plate` + `svg#bs-howitworks-svg`, first child of `#how-it-works`. Both language `<ol>`s (8 items each) get `data-step="1"`..`"8"`. Same click/active-highlight model as every prior page.

Step mapping, from `frames = buildPrefixSumFrames([1,2,3,-3,2], 3)`:
1. `frames[0]` — `count = 0`, `total = 0`.
2. `frames[0]` again — seeding `seen = {0: 1}` (no separate visual exists for this, same starting frame).
3. `frames[1]` — first scan step (index 0, "walk through the array").
4. `frames[1]` again — "add the current number to total" (same scan moment).
5. `frames[2]` — index 0's need computed, no match yet.
6. `frames[4]` — index 1's record frame: the first match appears (`box [0,1]`).
7. `frames[8]` — index 3's record frame: recording after lookup, a third box appears (`[0,3]`).
8. `frames[10]` — final frame: all 3 boxes visible, the loop is done.

Default on load: step 1 rendered and active.

## Verification

`node --check viz-prefix-sum.js`; browser checks for `#intuition` autoplay-once+replay (boxes accumulate to 3 and stay), all 8 `#how-it-works` steps (both languages, active state persists across a language switch), reduced motion, mobile width.
