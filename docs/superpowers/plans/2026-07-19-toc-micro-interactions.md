# TOC Micro-Interactions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add hover lift/glow, scroll-triggered stagger entrance, and an animated counter to the Specimens TOC grid (`.toc-grid` / 9 `.toc-card` entries) in `index.html`, with a `prefers-reduced-motion` fallback for each.

**Architecture:** CSS transitions on `.toc-card`/`.toc-num` for hover (no JS). A single `IntersectionObserver` watching `.toc-grid` (fires once, then disconnects) toggles a CSS class that drives the stagger-in transition and kicks off a `requestAnimationFrame` count-up on the `tocCount` span. No new libraries.

**Tech Stack:** Vanilla CSS (transitions, custom easing), vanilla JS (`IntersectionObserver`, `requestAnimationFrame`), matching patterns already in `app.js`'s `heroRain` IIFE (lines 105-213).

## Global Constraints

- No new dependencies, no build step, no framework (project-wide rule).
- Every animation must check `window.matchMedia('(prefers-reduced-motion: reduce)').matches` and degrade per spec: reduced motion = cards appear instantly at full opacity/position, hover keeps only the existing background tint (no lift/scale/shadow), counter shows "09" immediately with no tween.
- Bouncy easing for both hover and entrance: `cubic-bezier(.34,1.56,.64,1)`.
- Counter logic must only mutate the numeric prefix of the `tocCount` span, never replace the whole text node — `data-i18n` re-application on language toggle (`applyStaticTranslations()` in `app.js`) must still work correctly afterward.
- Verify JS changes with `node --check app.js` (no test framework in this project — see `CLAUDE.md`).
- Manual verification: serve via `python3 -m http.server` from repo root and check in a browser (desktop viewport + devtools `prefers-reduced-motion` emulation).

---

## Task 1: Card hover micro-interaction

**Files:**
- Modify: `styles.css:92-98` (existing `.toc-grid`/`.toc-card`/`.toc-num` rules)
- Modify: `styles.css:241-243` (existing `@media (prefers-reduced-motion: reduce)` block — append overrides, don't add a second media query)

**Interfaces:**
- Consumes: nothing (pure CSS, existing DOM structure `.toc-card > .toc-card-link > .toc-num`).
- Produces: nothing consumed by later tasks — independent of Task 2/3.

- [ ] **Step 1: Update `.toc-card` base rule to add a reserved border and multi-property transition**

Replace `styles.css:93`:
```css
.toc-card{ background:var(--paper); padding:22px; transition:background .15s ease; }
```
with:
```css
.toc-card{
  background:var(--paper);
  padding:22px;
  border:1px solid transparent;
  transition:background .15s ease,
    transform .28s cubic-bezier(.34,1.56,.64,1),
    box-shadow .28s cubic-bezier(.34,1.56,.64,1),
    border-color .28s cubic-bezier(.34,1.56,.64,1);
}
```
(The `border:1px solid transparent` reserves the space up front so the later border-color change on hover doesn't shift layout.)

- [ ] **Step 2: Add hover/focus-within lift, glow, and border rules**

After the existing `.toc-card:hover{ background:var(--paper-dark); }` rule (`styles.css:94`), add:
```css
.toc-card:hover, .toc-card:focus-within{
  background:var(--paper-dark);
  transform:translateY(-6px);
  box-shadow:0 8px 20px rgba(181,68,46,.18);
  border-color:var(--rust);
}
```
(Keep the original `.toc-card:hover{ background:var(--paper-dark); }` line as-is or fold it into this combined rule — either is fine as long as the background tint still applies on plain `:hover`.)

- [ ] **Step 3: Add `.toc-num` hover pop**

After the existing `.toc-num{ font-family:'JetBrains Mono',monospace; color:var(--rust); font-size:13px; }` rule (`styles.css:96`), add:
```css
.toc-num{
  display:inline-block;
  transition:transform .28s cubic-bezier(.34,1.56,.64,1),
    text-shadow .28s cubic-bezier(.34,1.56,.64,1),
    letter-spacing .28s cubic-bezier(.34,1.56,.64,1);
}
.toc-card:hover .toc-num, .toc-card:focus-within .toc-num{
  transform:scale(1.08);
  letter-spacing:.03em;
  text-shadow:0 1px 8px rgba(181,68,46,.35);
}
```

- [ ] **Step 4: Add reduced-motion override**

In the existing block at `styles.css:241-243`:
```css
@media (prefers-reduced-motion: reduce){
  *{ transition:none !important; animation:none !important; scroll-behavior:auto !important; }
}
```
add inside it (the blanket `transition:none` stops the animated glide, but `transform`/`box-shadow`/`border-color` would still jump to their hover values instantly unless the values themselves are neutralized):
```css
  .toc-card:hover, .toc-card:focus-within{
    transform:none;
    box-shadow:none;
    border-color:transparent;
  }
  .toc-card:hover .toc-num, .toc-card:focus-within .toc-num{
    transform:none;
    text-shadow:none;
    letter-spacing:normal;
  }
```

- [ ] **Step 5: Manual verification**

Run: `python3 -m http.server 8000` from repo root, open `http://localhost:8000/index.html`.
Expected:
- Hovering/focusing any TOC card lifts it, adds a rust-tinted shadow and border, and the card's number label scales up with a subtle glow. Motion has a slight overshoot (bounce), reverses cleanly on mouse-out.
- In devtools, emulate `prefers-reduced-motion: reduce` (Rendering tab → "Emulate CSS prefers-reduced-motion"), reload, hover a card again: only the background tint changes, no lift/scale/shadow/border.

- [ ] **Step 6: Commit**

```bash
git add styles.css
git commit -m "feat: add TOC card hover lift and glow micro-interaction"
```

---

## Task 2: Scroll-triggered stagger entrance

**Files:**
- Modify: `styles.css` (new rules, add near the `.toc-grid`/`.toc-card` block, e.g. after Task 1's additions around line ~110)
- Modify: `app.js` (new IIFE, inserted immediately after the `heroRain` IIFE closes at `app.js:213`, before the `heroSort` comment block at `app.js:215`)

**Interfaces:**
- Consumes: DOM elements `.toc-grid` and `.toc-card` (existing, in `index.html`).
- Produces: nothing consumed by Task 3 directly — Task 3 registers its own independent observer callback triggered by the same `.toc-grid` intersection point, but is implemented as a separate IIFE so it does not depend on Task 2's internals.

- [ ] **Step 1: Add entrance CSS classes**

Add to `styles.css`, near the TOC rules (after the Task 1 additions):
```css
.toc-card.toc-anim{
  opacity:0;
  transform:translateY(24px);
  transition:opacity .42s cubic-bezier(.34,1.56,.64,1),
    transform .42s cubic-bezier(.34,1.56,.64,1);
}
.toc-card.toc-anim.toc-anim-visible{
  opacity:1;
  transform:translateY(0);
}
```
(No reduced-motion override needed here — the JS in Step 2 never adds the `.toc-anim` class when reduced motion is on, so cards stay at their normal default opacity/position.)

- [ ] **Step 2: Add the entrance IIFE to `app.js`**

Insert immediately after the `heroRain` IIFE's closing `})();` (`app.js:213`), before the `HERO — FIG. 0` comment block:
```js
  /* ============================================================
     TOC — scroll-triggered stagger entrance for the specimen cards.
     ============================================================ */
  (function tocEntrance(){
    const grid = document.querySelector('.toc-grid');
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll('.toc-card'));
    if (!cards.length) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    cards.forEach((card, i) => {
      card.classList.add('toc-anim');
      card.style.transitionDelay = (i * 90) + 'ms';
    });

    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        cards.forEach(card => card.classList.add('toc-anim-visible'));
        io.unobserve(grid);
      });
    }, { threshold: 0.2, rootMargin: '-10% 0px' });
    io.observe(grid);
  })();
```

- [ ] **Step 3: Syntax check**

Run: `node --check app.js`
Expected: no output (exit code 0).

- [ ] **Step 4: Manual verification**

Run: `python3 -m http.server 8000`, open `http://localhost:8000/index.html`.
Expected:
- Load the page at the top, scroll down slowly toward the TOC section: cards fade/slide in from below with a visible left-to-right, top-to-bottom stagger (card 1 first, card 9 last, ~720ms spread), bouncy easing.
- Scroll back up above the TOC and back down again: cards stay visible, animation does not replay.
- With `prefers-reduced-motion: reduce` emulated in devtools, reload and scroll to the TOC: all 9 cards are visible immediately at full opacity with no delay or motion.

- [ ] **Step 5: Commit**

```bash
git add styles.css app.js
git commit -m "feat: add scroll-triggered stagger entrance to TOC cards"
```

---

## Task 3: Animated counter

**Files:**
- Modify: `app.js` (new IIFE, inserted immediately after the `tocEntrance` IIFE added in Task 2)

**Interfaces:**
- Consumes: DOM element `[data-i18n="tocCount"]` (existing, in `index.html:86`); reads its current `textContent` (populated by `applyStaticTranslations()` at `app.js:98`, e.g. `"09 CATALOGUED"` / `"09 TA QAYD ETILGAN"`) to extract the non-numeric suffix so the count-up preserves the active language's label.
- Produces: nothing consumed elsewhere.

- [ ] **Step 1: Add the counter IIFE to `app.js`**

Insert immediately after the `tocEntrance` IIFE from Task 2:
```js
  /* ============================================================
     TOC — animated 00→09 count-up on the "CATALOGUED" label.
     ============================================================ */
  (function tocCounter(){
    const el = document.querySelector('[data-i18n="tocCount"]');
    const grid = document.querySelector('.toc-grid');
    if (!el || !grid) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    const TARGET = 9;
    const DURATION = 900;
    let played = false;

    function setCount(n, suffix){
      el.textContent = String(n).padStart(2, '0') + ' ' + suffix;
    }

    function play(){
      if (played) return;
      played = true;
      const suffix = (el.textContent || '').replace(/^\d+\s*/, '');
      const start = performance.now();
      function frame(now){
        const t = Math.min(1, (now - start) / DURATION);
        setCount(Math.round(t * TARGET), suffix);
        if (t < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        play();
        io.unobserve(grid);
      });
    }, { threshold: 0.2, rootMargin: '-10% 0px' });
    io.observe(grid);
  })();
```
Note: this registers its own `IntersectionObserver` on `.toc-grid` independent of Task 2's — both fire on the same scroll event in practice, keeping the two features decoupled (Task 2 or 3 can be reverted independently without breaking the other).

- [ ] **Step 2: Syntax check**

Run: `node --check app.js`
Expected: no output (exit code 0).

- [ ] **Step 3: Manual verification**

Run: `python3 -m http.server 8000`, open `http://localhost:8000/index.html`.
Expected:
- Scroll to the TOC section: the counter next to "Specimens in this guide" animates from "00 CATALOGUED" up to "09 CATALOGUED" over ~900ms, alongside the card entrance.
- After the count-up finishes, click the language toggle (EN/UZ): the label switches correctly to `"09 TA QAYD ETILGAN"` and back to `"09 CATALOGUED"`, with the "09" staying intact both times.
- With `prefers-reduced-motion: reduce` emulated, reload and scroll to the TOC: the label reads "09 CATALOGUED" immediately, no count-up.

- [ ] **Step 4: Commit**

```bash
git add app.js
git commit -m "feat: add animated count-up to TOC catalogued counter"
```

---

## Self-Review Notes

- Spec coverage: §1 hover → Task 1; §2 entrance/stagger → Task 2; §3 counter → Task 3; §4 accessibility → reduced-motion handling folded into each task (CSS override in Task 1, early-return guards in Task 2/3).
- No placeholders: all CSS/JS is complete, no TBD/"add appropriate" phrasing.
- Type/name consistency: `.toc-anim` / `.toc-anim-visible` class names and `.toc-grid` / `.toc-card` / `[data-i18n="tocCount"]` selectors are used identically across Task 2 and Task 3 (no shared JS state between them by design — see Task 3 Step 1 note).
