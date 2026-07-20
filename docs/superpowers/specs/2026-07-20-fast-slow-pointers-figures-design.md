# Animation figures on fast-slow-pointers.html

## Scope

`algos/fast-slow-pointers.html`, `#intuition` + `#how-it-works` (no `#complexity`). New isolated file `viz-fast-slow-pointers.js`. First linked-list engine — nodes and edges like BFS's engine, but this time two named pointers (`slow`/`fast`) move along a fixed path rather than a frontier expanding outward, and — unlike every prior page — the `#how-it-works` figure needs **two different node layouts** (a cyclic list for steps 1-6, a straight/acyclic list for step 7's "no cycle" outcome), since a cycle existing or not is a structural property, not a value you can swap like binary-search's target. `renderFrame` therefore must support rebuilding its cached elements when the node/edge layout itself changes between frames (rare — only when switching to/from step 7), not just updating states.

## Fixed example data

**Cyclic list** (used by `#intuition` and steps 1-6): 8 nodes, `id` 0-7. `next = [1,2,3,4,5,6,7,3]` (straight tail 0→1→2, then a 5-node loop 3→4→5→6→7→3). Coordinates (viewBox `0 0 340 160`): tail nodes 0,1,2 at `(30,80)`, `(80,80)`, `(130,80)`; loop nodes 3-7 placed evenly around a circle centered at `(255,80)` radius 55 — 3 at `(200,80)`, 4 at `(238,28)`, 5 at `(300,48)`, 6 at `(300,112)`, 7 at `(238,132)`. Edges: `0-1,1-2,2-3,3-4,4-5,5-6,6-7,7-3` (the last one closes the loop; all edges are directed but drawn as plain lines, no arrowheads — direction is implied by the fixed layout).

**Straight list** (used only by step 7): 5 nodes, `id` 0-4, `next = [1,2,3,4,null]`. Coordinates: `(40,80), (100,80), (160,80), (220,80), (280,80)`. Edges: `0-1,1-2,2-3,3-4`.

## `simulateTortoiseHare(next, start)`

Pure pointer-chase simulation, shared by both layouts (takes an adjacency array and a start id, returns a list of `{slow, fast, meet}` — no coordinates). Behavior:
1. Push `{slow: start, fast: start, meet: false}` (the initial state, both pointers at the head).
2. While `fast !== null && next[fast] !== null` (the real algorithm's guard, checked before advancing): `slow = next[slow]`; `fast = next[next[fast]]`; push `{slow, fast, meet: slow === fast}`; if `slow === fast`, stop.
3. Return the accumulated list.

For the cyclic list this produces 6 entries (initial + 5 turns, meeting at node 5). For the straight list it produces 3 entries (initial + 2 turns; the guard fails on the 3rd check since node 4's `next` is `null`, so the loop exits without a 4th entry — `slow=2, fast=4` is the final, non-meeting state).

## Frame assembly

A frame is `{ nodes: Array<{id, x, y, state}>, edges: Array<[a,b]>, holdMs }`, where `state` is `'default' | 'slow' | 'fast' | 'meet'`. Given a layout's `positions` and `edges`, and the simulation steps: for each step, build a frame where every node is `'default'` except: if `step.meet` is true, the shared node becomes `'meet'`; else if `step.slow === step.fast` (only true for the very first, pre-movement step), that single node becomes `'slow'`; else the `step.slow` node becomes `'slow'` and the `step.fast` node becomes `'fast'`. `holdMs` is 550 for every frame except the last, which is 1200.

**Color rules:**
- Node `default` → fill `var(--paper-dark)`, stroke `var(--ink)`, stroke-width 1.5, solid.
- Node `slow` → fill `var(--paper-dark)`, stroke `var(--rust)`, stroke-width 2.5, solid.
- Node `fast` → fill `var(--paper-dark)`, stroke `var(--rust)`, stroke-width 2.5, dashed (`stroke-dasharray: 3 2`) — visually distinguishes "the sprinter" from "the jogger" using the same accent color.
- Node `meet` → fill `var(--mustard)`, stroke `var(--ink)`, stroke-width 1.5, solid.
- Edges are always `var(--ink)`, stroke-width 1.5, never state-colored (traversal direction isn't tracked visually here, unlike BFS).

## `renderFrame(svgEl, frame)` — layout-aware caching

Unlike every prior page's `renderFrame`, this one must detect when the underlying node/edge layout itself changes (not just states), since `#how-it-works` switches between the cyclic and straight layouts depending on which step is clicked. Cache a signature string per `svgEl` (e.g. the frame's node id list joined with its edge-pair list). On each call: if the signature differs from what's cached (or nothing is cached yet), clear the SVG and rebuild fresh `<line>`/`<circle>` elements from this frame's `nodes`/`edges`, then store the new signature and element references; otherwise reuse the cached elements and just update each node circle's fill/stroke/stroke-width/stroke-dasharray from its current `state` (line elements never need per-frame updates, since edges are always the same static ink color).

## `#intuition`

`viz-plate viz-plate--tall` + `svg#bs-intuition-svg` (340×160) + `viz-replay`, first child of `#intuition`. Frames from the cyclic list, `simulateTortoiseHare([1,2,3,4,5,6,7,3], 0)` assembled with the cyclic layout's positions/edges. Autoplay once via `createPlayer`, stops on the meet frame (node 5, mustard), replay restarts.

Trimmed English: "Watch the loop below: the solid ring is the tortoise, the dashed ring is the hare, moving twice as fast. On a straight path the hare would simply vanish off the end — but inside a loop, the gap between them shrinks every step until they land on the same node."

Trimmed Uzbek: "Quyidagi loop'ga qarang: to'liq halqa — toshbaqa, shtrixli halqa esa undan ikki baravar tez harakatlanadigan quyon. To'g'ri yo'lda quyon oxirigacha yetib g'oyib bo'lar edi — lekin loop ichida ular orasidagi masofa har qadamda qisqarib, oxir-oqibat bir xil node'da uchrashadi."

## `#how-it-works`

`viz-plate viz-plate--tall` + `svg#bs-howitworks-svg` (340×160), first child of `#how-it-works`. Both language `<ol>`s (7 items) get `data-step="1"`..`"7"`. Same click/active-highlight model as every prior page.

Step mapping — `cyclic = <cyclic-layout frames>` (6 frames, index `5` is the meet frame), `straight = <straight-layout frames>` (3 frames, index `2` is the final non-meeting frame):
1. `cyclic[0]` — both pointers start at the head (`slow = fast = head`).
2. `cyclic[0]` again is the "check the guard" moment conceptually — instead, to give step 2 its own distinct frame, reuse `cyclic[1]` (first turn already taken) framed as "the guard that permitted this turn." (Both steps 1 and 2 precede any node-state difference beyond the start, so step 2 uses the first turn's frame to show the guard having just permitted movement.)
3. `cyclic[1]` — same frame as step 2 (moving the tortoise one step is part of the same first turn) — acceptable since steps 3 and 4 describe the two halves of one already-executed turn; both point at its result.
4. `cyclic[1]` — the hare's two-step move, same first-turn frame as steps 2-3 (all three describe one turn's mechanics; the frame shows the outcome).
5. `cyclic[5]` — the meet frame — "if slow is fast, return True."
6. `cyclic[2]` — a middle turn (turn 2, no meet yet) — "if not equal, take another turn."
7. `straight[2]` — the straight list's final frame (`slow=2, fast=4`, no meet) — "if the guard eventually fails, no cycle."

(Steps 2-4 sharing one frame is a deliberate simplification: unlike the array-based pages, a single pointer-chase turn does not decompose into visually distinct sub-moments the way a comparison-then-swap did for bubble sort — the guard check, the tortoise's move, and the hare's move all happen invisibly within one turn and only the turn's *result* is renderable. Re-clicking steps 2, 3, or 4 will show the identical frame; this is expected, not a bug.)

Default on load: step 1 rendered and active.

## Verification

`node --check viz-fast-slow-pointers.js`; browser checks for `#intuition` autoplay-once+replay (solid/dashed rings advance, meet at node 5 turns mustard), all 7 `#how-it-works` steps (both languages, active state persists across a language switch, step 7 correctly swaps to the 5-node straight layout and back to the 8-node cyclic layout when another step is clicked afterward), reduced motion, mobile width.
