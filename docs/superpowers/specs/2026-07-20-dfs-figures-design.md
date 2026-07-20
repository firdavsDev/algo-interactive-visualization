# Animation figures on dfs.html

## Scope

`algos/dfs.html`, `#intuition` + `#how-it-works` (8 steps, no `#complexity`). New isolated file `viz-dfs.js`. Reuses BFS's graph-rendering approach (nodes/edges, `WeakMap`-cached circles/lines) but with a **stack** instead of a queue, which — on the same graph — produces a genuinely different traversal order and, crucially, must handle **duplicate stack entries**: a node can be pushed more than once before it's ever popped, and if it's popped again after already being visited, the algorithm skips it. That skip case gets its own transient visual state.

## Fixed example graph

**Same graph as BFS** (`docs/superpowers/specs/2026-07-20-bfs-figures-design.md`), same coordinates, for a direct side-by-side contrast between the two pages: 7 nodes, edges `0-1,0-2,0-3,1-4,2-4,2-5,3-5,3-6`, start node 0.

## `buildDfsFrames()`

Simulates the real iterative stack-based DFS from the page's own `#how-it-works` text: `stack = [start]`, `visited = {}`; while the stack isn't empty, pop the **top** (end of the array); if already visited, skip; otherwise mark visited, then push every unvisited neighbor.

Running this on the fixed graph, adjacency built by iterating the edge list in the order given (so `adj[0] = [1,2,3]`, `adj[2] = [0,4,5]`, `adj[3] = [0,5,6]`, etc.), produces pop order `0, 3, 6, 5, 2, 4, 1`, followed by two skip events (node 2 and node 1 each get popped a second time after already being visited, since they were pushed twice by different neighbors before either was explored) — a deliberately different order from BFS's `0,1,2,3,4,5,6`, plus two concrete skip examples for step 3's text.

Frame sequence:
1. **Frame 0:** every node `'default'`, every edge `'default'`.
2. **For each pop:**
   - If the popped node is already visited: push one **skip frame** — that node's *displayed* state (not its persisted state) becomes `'skipped'` for this frame only; everything else stays as it was. `holdMs: 700`.
   - Otherwise: mark it visited; if a previous frontier node exists, it settles back to `'visited'`. Push a **frontier frame** — the popped node becomes `'frontier'`. `holdMs: 550`. Then push every unvisited neighbor onto the stack and mark each newly-traversed edge `'traversed'`. Push an **expand frame** reflecting those new edge/neighbor states, same node still `'frontier'`. `holdMs: 750`.
3. **Final frame:** the last frontier node settles to `'visited'`. `holdMs: 1200`.

This produces 18 frames total (indices 0-17): `0`=init, frontier/expand pairs at `(1,2)`=pop 0, `(3,4)`=pop 3, `(5,6)`=pop 6, `(7,8)`=pop 5, `(9,10)`=pop 2, `(11,12)`=pop 4, `(13,14)`=pop 1, then `15`=skip node 2, `16`=skip node 1, `17`=final.

**Color rules** (extends BFS's node vocabulary with one new transient state):
- `default` → fill `var(--paper-dark)`, stroke `var(--ink)`, width 1.5.
- `visited` → fill `var(--mustard)`, stroke `var(--ink)`, width 1.5.
- `frontier` → fill `var(--mustard)`, stroke `var(--rust)`, width 2.5, solid.
- `skipped` (new) → fill `var(--mustard)`, stroke `var(--rust)`, width 2.5, **dashed** (`stroke-dasharray: 3 2`) — visually distinguishes "popped again but already committed, does nothing" from `frontier`'s "popped and actively committing," reusing the same solid-vs-dashed-rust language established by the fast-slow-pointers page.
- Edges: `default` → `var(--ink)`, width 1.5. `traversed` → `var(--rust)`, width 2.5 (identical to BFS).

**Rendering:** reuses BFS's exact `renderFrame` approach (circle-per-node keyed by id, line-per-edge, `WeakMap` cache since only one fixed layout is ever used on this page — no rebuild-on-layout-change logic needed here, unlike fast-slow-pointers).

## `#intuition`

`viz-plate viz-plate--tall` + `svg#bs-intuition-svg` (340×160) + `viz-replay`, first child of `#intuition`. `buildDfsFrames()` autoplays once, stops on the final settled frame, replay restarts.

Trimmed English: "Watch the graph below: each dive commits to one neighbor and follows it as deep as it goes before backing up — a completely different order from BFS's rings, using the exact same graph."

Trimmed Uzbek: "Quyidagi grafga qarang: har bir sho'ng'ish bitta qo'shniga bog'lanadi va orqaga qaytishdan oldin uni iloji boricha chuqur kuzatadi — bir xil grafda, lekin BFS'ning halqalaridan mutlaqo boshqa tartibda."

## `#how-it-works`

`viz-plate viz-plate--tall` + `svg#bs-howitworks-svg` (340×160), first child of `#how-it-works`. Both language `<ol>`s (8 items) get `data-step="1"`..`"8"`. Same click/active-highlight model as every prior page.

Step mapping, from `frames = buildDfsFrames()`:
1. `frames[0]` — empty stack + push start, empty visited set.
2. `frames[1]` — pop the top of the stack (node 0).
3. `frames[15]` — the first skip event (node 2, popped again after already visited) — "if already visited, skip."
4. `frames[1]` again — "mark visited now, at the moment of popping" (same pop-0 frontier frame; the commit is part of that same event).
5. `frames[2]` — expand frame for node 0: neighbors 1, 2, 3 pushed, edges traversed.
6. `frames[3]` — frontier frame for node 3 (the *last*-pushed of node 0's batch, popped next — direct LIFO evidence).
7. `frames[6]` — expand frame for node 6: a dead end (no new neighbors to push), the stack simply continues with whatever's beneath.
8. `frames[17]` — final frame: stack empty, every reachable node visited.

Default on load: step 1 rendered and active.

## Verification

`node --check viz-dfs.js`; browser checks for `#intuition` autoplay-once+replay (pop order `0,3,6,5,2,4,1` with two skip beats near the end, dashed rust stroke visible on the skips), all 8 `#how-it-works` steps (both languages, active state persists across a language switch), reduced motion, mobile width.
