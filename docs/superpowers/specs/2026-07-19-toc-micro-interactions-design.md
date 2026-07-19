# TOC Micro-Interactions Design

## Problem

The landing page (`index.html`) hero already has a live canvas effect (`#hero-rain`), but the Specimens TOC grid (`.toc-grid`, 9 `.toc-card` entries) is static — hover only tints the background, cards appear instantly on load, and the "09 CATALOGUED" counter is a fixed string. This is the flattest part of an otherwise lively page.

## Goal

Add playful, low-dependency motion to the TOC section only: card hover, scroll-triggered entrance, and an animated counter. No new libraries — vanilla CSS transitions/keyframes + `IntersectionObserver`, consistent with the project's existing "no dependencies, no build step" rule and the `prefers-reduced-motion` pattern already used in `app.js`.

Out of scope: hero section changes, specimen sections, explain pages, per-card mini-visualizations (a larger effort, not part of this pass).

## 1. Card hover

`.toc-card` on `:hover` / `:focus-within`:
- `transform: translateY(-6px)`
- `box-shadow: 0 8px 20px rgba(181,68,46,.18)` (rust-tinted)
- `border-color` (of the card, via an added inner border or outline) shifts toward `--rust`
- `.toc-num` inside the hovered card scales to `1.08` and its color pop intensifies (already rust, so increase weight/letter-spacing slightly or add a subtle text-shadow)
- Transition timing: `280ms cubic-bezier(.34,1.56,.64,1)` (slight overshoot — "playful" per user's chosen intensity level)

Keep the existing `.toc-card:hover{ background:var(--paper-dark); }` background tint as-is; this is additive.

## 2. Scroll stagger-in entrance

- New `IntersectionObserver` (mirrors the pattern already in `app.js` around line 224-243) watching `.toc-grid`'s root, or each `.toc-card` individually — implementation should pick whichever is simpler given existing code structure, but must fire once per card (unobserve after first trigger).
- Root margin: `-10%` (fires slightly before the grid is fully in view).
- Threshold: `~0.2`.
- Initial state (before intersect): `opacity:0; transform:translateY(24px);`
- On intersect: transition to `opacity:1; transform:translateY(0);` over `420ms`, same bouncy easing as hover (`cubic-bezier(.34,1.56,.64,1)`).
- Stagger: index-based delay, `90ms * cardIndex` (card 1 = 0ms, card 9 = 720ms), applied via inline `transition-delay` or a CSS custom property set per card (e.g. `--stagger-i`) at render/init time.

## 3. Animated counter

- Target: the `<span data-i18n="tocCount">09 CATALOGUED</span>` element in `.toc-head`.
- Triggered by the same intersection event as the grid (first time `.toc` section enters view).
- Counts up from `00` to `09` over ~900ms (roughly matching the stagger's total finish time), updating the numeric prefix while keeping the translated "CATALOGUED" suffix intact (must not break the `data-i18n` / translation swap — the counter logic should only mutate the numeric portion, not replace the whole text node wholesale, so language toggling after the animation still works).

## 4. Accessibility

All three effects check `window.matchMedia('(prefers-reduced-motion: reduce)').matches` before animating, following the existing convention in `app.js` (lines 131, 243):
- Reduced motion: cards appear instantly at full opacity/position (no stagger delay), hover keeps only the background tint (no lift/scale/shadow), counter renders "09" immediately with no count-up tween.

## Files touched

- `styles.css` — new hover/entrance rules under the existing TOC section (~line 91-106 area)
- `app.js` — new `IntersectionObserver` block + counter logic, placed near the existing hero-rain / observer code for consistency

## Testing

Manual verification in browser (no test framework in this project):
- Hover each card: lift/glow/scale appears and reverses cleanly.
- Scroll to TOC from top: cards fade/slide in with visible stagger, once only (re-scrolling up and down doesn't replay it).
- Counter animates 00→09 on first view of TOC section.
- Toggle `prefers-reduced-motion` in devtools: all three effects degrade per section 4.
- Toggle language (EN/UZ) after counter animation completes: "CATALOGUED" / Uzbek equivalent still swaps correctly, "09" stays intact.
