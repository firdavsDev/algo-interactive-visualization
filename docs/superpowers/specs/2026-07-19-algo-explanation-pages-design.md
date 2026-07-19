# Algorithm Explanation Pages — Design

Date: 2026-07-19
Status: Approved

## Goal

The main page's per-algorithm descriptions are short. Add a dedicated explanation page for each of the nine algorithms so beginners can read a deep dive, see one classic LeetCode problem, and follow a step-by-step solution — in English and Uzbek.

## Constraints

- Static site, no build step, no dependencies (matches existing project).
- Deployed on GitHub Pages from repository root; main page is `index.html`.
- Full bilingual EN/UZ content; technical vocabulary stays English in both languages.

## File structure

```
algos/
  bubble-sort.html
  binary-search.html
  bfs.html
  two-pointers.html
  sliding-window.html
  fast-slow-pointers.html
  prefix-sum.html
  dp-1d.html
  dfs.html
explain.css   — shared styles for explanation pages, loaded after styles.css
explain.js    — shared logic for explanation pages
```

Each algorithm page is a separate, self-contained HTML file (user's chosen architecture). Shared look and behavior live in `explain.css` and `explain.js` so a layout change is one file, not nine.

## Page structure (every algo page, top to bottom)

1. **Header** — specimen number, algorithm name, tagline; "← Field Guide" link back to `../index.html`; language and sound toggle buttons in the same corner positions as the main page.
2. **Intuition** — a real-world analogy in beginner language.
3. **How it works** — numbered step-by-step walkthrough of the mechanism.
4. **Complexity** — time and space, with a plain-language explanation of *why*, not just the Big-O symbol.
5. **Common mistakes** — three to four traps beginners hit with this algorithm.
6. **When to use** — pattern-recognition cues (e.g. "sorted array + pair search → think two pointers").
7. **LeetCode practice** — exactly one classic problem per algorithm: problem restated simply, link to the problem on leetcode.com, then a step-by-step solution build-up ending in a commented Python solution rendered as a static highlighted code block styled like the existing code panels.
8. **Check yourself** — two to three quiz questions; the answer is hidden until the reader clicks to reveal it.
9. **Prev/next** — links to the previous and next algorithm pages, plus the same footer as the main page (copyright left, social icons right).

## LeetCode problem selection (one per algorithm)

| Algorithm | Problem |
|---|---|
| Bubble Sort | LC 912 Sort an Array (bubble variant explained; note about efficiency) |
| Binary Search | LC 704 Binary Search |
| BFS | LC 994 Rotting Oranges |
| Two Pointers | LC 167 Two Sum II — Input Array Is Sorted |
| Sliding Window | LC 643 Maximum Average Subarray I |
| Fast & Slow Pointers | LC 141 Linked List Cycle |
| Prefix Sum | LC 560 Subarray Sum Equals K |
| 1D DP | LC 70 Climbing Stairs |
| DFS | LC 200 Number of Islands |

Final wording of each walkthrough is authored at implementation time; problems may be swapped for an equally classic one if a better beginner fit is found while writing.

## Bilingual mechanism (explanation pages)

- Every content section is written twice in the HTML: a `div.i-en` block and a sibling `div.i-uz` block.
- The `<body>` carries `lang-en` or `lang-uz`; CSS hides the non-active language's blocks.
- The chosen language is persisted to `localStorage` under one key shared with the main page. `explain.js` reads it on load and wires the toggle button; `app.js` on the main page is updated to read/write the same key so language follows the user across all pages.
- Default language is English (matches current site default).

## Main page changes

- Each specimen card in the table of contents and each specimen section gets a "Learn more →" link to its algorithm page (bilingual label via existing `I18N` mechanism).
- `app.js` language toggle persists to and initializes from the shared `localStorage` key.

## Quiz behavior

- Question text visible; answer wrapped in a collapsed element revealed on click (no scoring, no state kept).
- Implemented once in `explain.js`, works for all pages.

## Error handling

- Pages are static; the only dynamic parts are language toggle, sound toggle, and quiz reveal. Each is wrapped so a missing element on a page never breaks the rest of the script (same defensive style as existing `app.js`).
- If `localStorage` is unavailable, toggles still work for the current page; the choice simply is not remembered.

## Testing

- Serve locally with a static server; open every algo page: check EN/UZ toggle flips all sections, quiz reveal works, prev/next links resolve, back link resolves, footer renders.
- Toggle language on the main page, navigate to an algo page, and confirm the language carried over (and the reverse direction).
- `node --check` on `explain.js`; browser console must be error-free on every page.

## Out of scope

- Interactive SVG visualizations on explanation pages (stay on the main page).
- More than one LeetCode problem per algorithm; solutions in languages other than Python.
- Any build tooling, bundling, or framework.
