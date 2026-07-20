# Animation figures on dp-1d.html

## Scope

`algos/dp-1d.html`, `#intuition` + `#how-it-works` (8 steps, no `#complexity`). New isolated file `viz-dp-1d.js`. Visual pattern: a growing bar-height table (like bubble-sort's complexity staircase) but each new bar's value is computed from the sum of the two immediately preceding bars, which get highlighted as "sources" right before the new bar fills in — directly showing the recurrence `dp[i] = dp[i-1] + dp[i-2]`.

## Fixed example data

Staircase of `n = 6` steps. `dp[1] = 1`, `dp[2] = 2` (seeded base cases), then `dp[3..6]` computed via the recurrence: `1, 2, 3, 5, 8, 13`.

## `buildDpFrames(n)`

Each frame is `{ state: { [i]: 'unfilled' | 'source' | 'filled' }, holdMs }` for `i` from `1` to `n`.

1. **Frame 0:** seed the base cases — `dp[1]` and `dp[2]` are `'filled'`, every other slot `'unfilled'`. `holdMs: 550`.
2. **For each `i` from `3` to `n`:** push a **source frame** — slots `i-1` and `i-2` become `'source'` (temporarily, for this frame only), slot `i` stays `'unfilled'`, everything else keeps its prior `'filled'`/`'unfilled'` state. `holdMs: 550`. Then compute `dp[i] = dp[i-1] + dp[i-2]`, push a **fill frame** — slot `i` becomes `'filled'`, slots `i-1`/`i-2` revert from `'source'` back to plain `'filled'`, `holdMs: 750`.
3. The last frame in the array gets `holdMs: 1200` regardless of type.

For `n = 6` this produces exactly 9 frames (indices 0-8): `0`=seed, then source/fill pairs at `(1,2)`, `(3,4)`, `(5,6)`, `(7,8)` for `i = 3,4,5,6`.

**Color rules:** `'unfilled'` → a flat, near-zero-height placeholder bar, fill `var(--paper-dark)`, stroke `var(--ink)` (same convention as bubble-sort's complexity staircase reveal — a slot that hasn't been computed yet stays visually empty). `'source'` → fill `var(--paper-dark)`, stroke `var(--rust)`, stroke-width 2.5 (the two cells currently feeding the recurrence). `'filled'` → fill `var(--mustard)`, stroke `var(--ink)` (computed and settled).

**Rendering:** reuses the exact bar-rect approach from every prior array page — one `<rect>` per slot `i`, `x` fixed by `i`'s position (bars never move), height proportional to `dp[i]` scaled against the max value in the fully-computed table (`13`) once a slot is `'filled'`; an `'unfilled'` slot renders at a fixed small placeholder height (not proportional to any value, since it has none yet) so the eventual growth reads clearly.

## `#intuition`

`viz-plate` + `svg#bs-intuition-svg` (340×140) + `viz-replay`, first child of `#intuition`. `buildDpFrames(6)` autoplays once, stops on the final frame (all 6 slots filled, values `1,2,3,5,8,13`), replay restarts.

Trimmed English: "Watch the bars below: each new slot is built from the sum of the two bars just before it — once a slot is filled, it's never recomputed, only reused."

Trimmed Uzbek: "Quyidagi ustunlarga qarang: har bir yangi katakcha undan oldingi ikkita ustunning yig'indisidan quriladi — bir marta to'ldirilgan katakcha hech qachon qayta hisoblanmaydi, faqat qayta ishlatiladi."

## `#how-it-works`

`viz-plate` + `svg#bs-howitworks-svg`, first child of `#how-it-works`. Both language `<ol>`s (8 items) get `data-step="1"`..`"8"`. Same click/active-highlight model as every prior page.

Step mapping, from `frames = buildDpFrames(6)`:
1. `frames[0]` — recognize the recurrence (nothing to show but the seeded base yet).
2. `frames[0]` again — the two base cases exist in this same seeded frame.
3. `frames[0]` again — "create the array" (same seeded state).
4. `frames[0]` again — "seed the table with the base cases" (same frame — it already reflects this).
5. `frames[1]` — first walk step (`i=3`): the source frame, showing slots 1 and 2 about to feed the recurrence.
6. `frames[2]` — `dp[3] = dp[2] + dp[1]` computed and filled.
7. `frames[8]` — final frame: `dp[6]` holds the answer, every slot filled.
8. `frames[7]` — a later source frame (`i=6`): only the two most recent slots (4 and 5) are highlighted, while slots 1-3 sit filled and untouched — visually the point that only the last two entries ever get read again.

Default on load: step 1 rendered and active.

## Verification

`node --check viz-dp-1d.js`; browser checks for `#intuition` autoplay-once+replay (bars grow left to right, source pairs highlight before each fill), all 8 `#how-it-works` steps (both languages, active state persists across a language switch, steps 1-4 all showing the same seeded frame is expected, not a bug), reduced motion, mobile width.
