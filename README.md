# The Algorithm Field Guide

An interactive, bilingual (English / Uzbek) field guide to nine common algorithms. Each algorithm is presented as a "specimen" with a labeled illustration you can run yourself — press play, watch it think, and step through it one decision at a time.

**Live demo:** https://firdavsdev.github.io/algo-interactive-visualization/

## Algorithms covered

1. Bubble Sort
2. Binary Search
3. Breadth-First Search (BFS)
4. Two Pointers
5. Sliding Window
6. Fast & Slow Pointers
7. Prefix Sum
8. 1D Dynamic Programming
9. Depth-First Search (DFS)

## Features

- **Interactive visualizations** — every algorithm has an animated SVG diagram with Play / Step / Reset controls and adjustable speed.
- **Synchronized code highlighting** — the pseudocode line being executed lights up as the animation runs.
- **Explanation pages** — each of the nine algorithms also gets a dedicated write-up (intuition, how it works, complexity, common mistakes, when to use it, a LeetCode walkthrough, and a self-check quiz), linked from the main page and chained together with prev/next navigation.
- **Bilingual** — full English / Uzbek translation, toggled with one click. Technical vocabulary stays in English in both languages. The language choice persists across the main page and every explanation page.
- **Sound effects** — short synthesized interaction sounds, always on.
- **No dependencies, no build step** — plain HTML, CSS, and vanilla JavaScript. Everything runs in the browser; no data leaves the page.

## Project structure

```
index.html          — page markup
css/
  styles.css        — all styles for the main page
  explain.css       — styles for the explanation pages
js/
  translations.js   — I18N object with English and Uzbek strings
  app.js            — visualizations, i18n wiring, sound, all logic
  explain.js        — shared chrome for explanation pages: language/mute persistence, quiz reveal
  viz-common.js     — shared animation player for explanation-page figures
  viz/              — one figure-animation script per explanation page (viz-bubble-sort.js, …)
algos/              — one explanation page per algorithm (e.g. bubble-sort.html, binary-search.html, dfs.html)
```

`translations.js` must load before `app.js` (it defines the global `I18N` object). Language choice (`afg-lang`) is stored in `localStorage` and shared between `app.js` and `explain.js`, so a preference set on one page carries over to every other page.

## Run locally

No build needed. Serve the folder with any static server:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Or just open `index.html` directly in a browser.

## Deploy (GitHub Pages)

1. Push this repository to GitHub.
2. In the repo: **Settings → Pages → Source**, choose the branch (e.g. `main`) and root folder.
3. The site will be served at `https://<username>.github.io/<repo>/` — `index.html` is picked up automatically.

## License

© 2026 Davronbek
