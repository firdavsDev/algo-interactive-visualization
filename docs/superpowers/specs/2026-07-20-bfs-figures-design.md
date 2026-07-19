# Animation figures on bfs.html

## Problem

Continuing the rollout from bubble-sort/binary-search, `algos/bfs.html` gets animated figures for `#intuition` and `#how-it-works`. `#complexity` (O(V+E)) is skipped — same call as binary-search, since the traversal figure already shows every node/edge being touched once.

## Scope

`algos/bfs.html` only. New isolated file `viz-bfs.js`, loaded only by this page. First graph-based engine in the codebase — nodes and edges instead of bars, and hand-placed 2D coordinates instead of the generic evenly-spaced bar layout used by the array pages.

## Fixed example graph

7 nodes, `id` 0-6. Node 0 is `start`. Edges (undirected): `0-1, 0-2, 0-3, 1-4, 2-4, 2-5, 3-5, 3-6`. Nodes 4 and 5 each have two ring-1 parents on purpose, so the traversal visibly demonstrates BFS's "visited marked at discovery, not at pop" rule (node 2 discovers 5 but must skip 4, since 1 already claimed it when node 1 was expanded).

Hand-placed coordinates (SVG viewBox `0 0 340 160`, radius 14 per node):
- node 0: (40, 80)
- node 1: (140, 30), node 2: (140, 80), node 3: (140, 130)
- node 4: (250, 50), node 5: (250, 110), node 6: (310, 130)

## `buildBfsFrames()`

No arguments — graph and start node are fixed. Simulates standard BFS (`queue = [0]`, `visited = {0}`) and produces:

1. **Frame 0 (initial):** node 0 `state: 'visited'`, every other node `state: 'default'`, every edge `state: 'default'`.
2. **For each pop, in visit order `[0, 1, 2, 3, 4, 5, 6]`:** push a **frontier frame** — the popped node's `state` becomes `'frontier'`; any node already `'frontier'` from the previous round settles back to `'visited'`; all node/edge states otherwise unchanged from the prior frame. Then push an **expand frame** — for each of the popped node's neighbors not yet in `visited`: mark that neighbor `'visited'` and mark the connecting edge `'traversed'`; add those neighbors to the visited set. (For pops 4, 5, 6, no new neighbors exist, so the expand frame is identical to its frontier frame except the node stays `'frontier'` — still pushed, to show BFS keeps draining the queue even with nothing left to discover.)
3. **Final frame:** the last frontier node settles to `'visited'`, nothing else changes — the fully-settled traversal tree.

`holdMs`: frontier frames 550, expand frames 750, the final settle frame 1200.

**Color rules:**
- Node `default` → fill `var(--paper-dark)`, stroke `var(--ink)`, stroke-width 1.5.
- Node `visited` → fill `var(--mustard)`, stroke `var(--ink)`, stroke-width 1.5.
- Node `frontier` → fill `var(--mustard)`, stroke `var(--rust)`, stroke-width 2.5.
- Edge `default` → stroke `var(--ink)`, stroke-width 1.5.
- Edge `traversed` → stroke `var(--rust)`, stroke-width 2.5.

## `#intuition` figure

`viz-plate` containing `<svg id="bs-intuition-svg" viewBox="0 0 340 160">` (note: taller viewBox than the array pages, since this is a 2D layout) plus a `viz-replay` button, first child of `#intuition`. Existing three prose paragraphs trimmed to one short paragraph per language. `buildBfsFrames()` plays once automatically via the same `createPlayer` pattern used on every prior page, stops on the settled frame, Replay restarts.

Trimmed English: "Watch the graph below: each ring lights up together before the next ring begins — the queue keeps discovery and visiting order in lockstep, so nothing farther away ever jumps the line."

Trimmed Uzbek: "Quyidagi grafga qarang: keyingi halqa boshlanishidan oldin har bir halqa birgalikda yonadi — queue topilish va ko'rish tartibini bir xil saqlaydi, shuning uchun uzoqroqdagi hech narsa navbatni buzolmaydi."

## `#how-it-works` figure

`viz-plate` containing `<svg id="bs-howitworks-svg" viewBox="0 0 340 160">`, first child of `#how-it-works`. The existing 7-item `<ol>` in both languages gets `data-step="1"` through `data-step="7"`. Same click/highlight interaction model as every prior page's `#how-it-works` figure — active state mirrored across both language lists.

Step-to-frame mapping, built from one call to `buildBfsFrames()` (indices below assume the frame order: `0`=initial, then per-pop `[frontier, expand]` pairs for pops `0,1,2,3,4,5,6` at indices `1,2` / `3,4` / `5,6` / `7,8` / `9,10` / `11,12` / `13,14`, then `15`=final settle):

1. `frames[0]` — initial (queue/visited set created, start added to both).
2. `frames[1]` — node 0 frontier (popped from queue).
3. `frames[3]` — node 1 frontier ("look at every neighbor," about to expand a node with a genuinely new neighbor).
4. `frames[4]` — node 1 expand (neighbor 4 newly discovered, marked visited, edge 1-4 traversed).
5. `frames[6]` — node 2 expand (neighbor 4 is already visited and stays untouched; neighbor 5 is newly discovered — demonstrates the discovery-order/no-double-queue rule).
6. `frames[9]` — node 4 frontier (ring 2 begins; the "go back to step 2" repeat).
7. `frames[15]` — final settled frame (queue empty, every reachable node visited).

Default state on load: step 1 rendered, step 1 marked active.

## Verification

Same as prior pages: `node --check viz-bfs.js`; manual browser checks for `#intuition` autoplay-once+replay, all 7 `#how-it-works` steps in both languages with active-state surviving a language switch, `prefers-reduced-motion` (existing shared `.viz-plate rect` CSS rule, no new JS needed), and mobile width (375px) — the taller 160-height viewBox needs an explicit check that it doesn't overflow at that width.
