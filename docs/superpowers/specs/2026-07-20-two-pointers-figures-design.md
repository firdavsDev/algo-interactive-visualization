# Animation figures on two-pointers.html

## Scope

`algos/two-pointers.html`, `#intuition` + `#how-it-works` (no `#complexity`, matching binary-search/bfs precedent). New isolated file `viz-two-pointers.js`. Engine is structurally identical to `viz-binary-search.js` (bars, `active`/`comparing`/`discarded`/`found` states, `[lo, hi]` shrinking range) with one difference: **two** indices (`left` and `right`) are highlighted as `'comparing'` simultaneously per round, instead of one `mid`.

## Fixed example data

Sorted array `[1, 3, 5, 7, 9, 11, 14]`.

## `buildTwoPointerFrames(values, target)`

1. **Frame 0:** every index `state: 'active'` (the whole array is `[left, right]`).
2. **While `left < right`:** push a **compare frame** — indices `left` and `right` get `'comparing'`; indices outside `[left, right]` get `'discarded'`; indices strictly between stay `'active'`. Then:
   - If `values[left] + values[right] === target`: push a **found frame** (both indices `'found'`) and stop.
   - If the sum `< target`: `left += 1` (only the left pointer can raise the sum).
   - Else: `right -= 1`.
   - Push a **resolve frame** reflecting the new `[left, right]` (outside → `'discarded'`, inside → `'active'`).
3. If the loop exits via `left >= right` without a match, the last resolve frame (everything `'discarded'`) is the correct "no pair found" visual — no extra frame type needed.

`holdMs`: compare 550, resolve 750, last frame in the sequence 1200 (same convention as every prior page).

Color rules identical to `viz-binary-search.js`'s `stateColors` (`active`/`comparing`/`discarded`/`found` → same fill/stroke/opacity values).

## `#intuition`

`viz-plate` + `svg#bs-intuition-svg` (340×140, same as binary-search) + `viz-replay` button, first child of `#intuition`. `buildTwoPointerFrames([1, 3, 5, 7, 9, 11, 14], 16)` — 4 rounds, ends found at indices 2 and 5 (values 5 + 11). Autoplay once, replay button, no loop.

Trimmed English: "Watch the bars below: one pointer starts at each end and steps inward — too small, move left up; too big, move right down — until they meet or find a pair that sums to the target."

Trimmed Uzbek: "Quyidagi ustunlarga qarang: bitta pointer har uchdan boshlanadi va ichkariga qadam tashlaydi — yig'indi kichik bo'lsa, left'ni oldinga suring; katta bo'lsa, right'ni orqaga torting — toki ular uchrashguncha yoki yig'indisi target'ga teng juftlik topilguncha."

## `#how-it-works`

`viz-plate` + `svg#bs-howitworks-svg`, first child of `#how-it-works`. Both language `<ol>`s (7 items each) get `data-step="1"`..`"7"`. Same click/active-highlight interaction as every prior page.

Step mapping, from `found = buildTwoPointerFrames([1,3,5,7,9,11,14], 16)` (9 frames: 0 initial, then 4 rounds × 2, the last round's second frame being the found frame at index 8) and `notFound = buildTwoPointerFrames([1,3,5,7,9,11,14], 2)` (terminal frame = last element of whatever length that produces):

1. `found[0]` — initial boundaries.
2. `found[1]` — round 1 compare (indices 0 and 6).
3. `found[8]` — the found frame (indices 2 and 5, "if sum equals target").
4. `found[2]` — round 1 resolve (sum too small, `left += 1`).
5. `found[4]` — round 2 resolve (sum too big, `right -= 1`).
6. `found[5]` — round 3 compare (narrowed range, "go back to step 2").
7. `notFound[notFound.length - 1]` — the not-found run's terminal frame.

Default on load: step 1 rendered and active.

## Verification

`node --check viz-two-pointers.js`; browser checks for `#intuition` autoplay-once+replay, all 7 `#how-it-works` steps (both languages, active state surviving a language switch), reduced-motion (existing shared CSS), mobile width.
